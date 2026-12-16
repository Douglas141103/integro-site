import {clearGlyphs,raster} from './formulas.js'
let worker,offline=false,sequence=0,idle
const pending=new Map(),ready=new Map()
function stop(){
 worker?.terminate()
 worker=null
 clearTimeout(idle)
}
function release(){
 clearTimeout(idle)
 if(!pending.size)idle=setTimeout(stop,90000)
}
function unavailable(){
 offline=true
 stop()
 for(const entry of pending.values()){
  clearTimeout(entry.timer)
  entry.reject(Error('workerUnavailable'))
 }
 pending.clear()
}
export function warmPrint(){
 if(offline||worker)return
 try{
  worker=new Worker(new URL('PrintWorker.js?v=162',location.href))
  worker.onerror=unavailable
  worker.onmessageerror=unavailable
  worker.onmessage=({data:{id,error,bytes}})=>{
   const entry=pending.get(id)
   if(!entry)return
   pending.delete(id)
   clearTimeout(entry.timer)
   release()
   if(error)entry.reject(Error(error))
   else entry.resolve(bytes)
  }
  release()
 }catch{unavailable()}
}
function inWorker(args){
 return new Promise((resolve,reject)=>{
  clearTimeout(idle)
  const id=++sequence
  pending.set(id,{resolve,reject,timer:setTimeout(unavailable,45000)})
  try{worker.postMessage({id,args})}catch{unavailable()}
 })
}
export function clearPrints(){
 ready.clear()
 clearGlyphs()
}
export function preparePdf(args,loadLib){
 const [tokens,sheet,lang,items,meta,image]=args
 // Private asset IDs are immutable. A new upload gets a different ID.
 const key=JSON.stringify([sheet?null:tokens,sheet,lang,items,meta?.visual?.ref?{...meta,backgrounds:!!meta.backgrounds}:meta])
 const found=ready.get(key)
 if(found&&found.image===image){
  ready.delete(key);ready.set(key,found);return found.result
 }
 const entry={image}
 entry.result=(async()=>{
  warmPrint()
  if(items.length)await raster(items)
  if(worker){
   try{return await inWorker(args)}catch(e){if(e.message!=='workerUnavailable')throw e}
  }
  const [printer]=await Promise.all(['PrintLib','PDFLib','fontkit'].map(loadLib))
  return printer.generate(...args)
 })()
 ready.set(key,entry)
 while(ready.size>3)ready.delete(ready.keys().next().value)
 const drop=()=>{if(ready.get(key)===entry)ready.delete(key)}
 entry.result.then(bytes=>{if(bytes.byteLength+key.length+(image?.length||0)>4500000)drop()},drop)
 return entry.result
}

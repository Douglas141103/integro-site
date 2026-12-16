// Same renderer as Download. Expensive font subsetting and PNG compression
// must not stop the spinner or touch handling on the main thread.
importScripts('PDFLib.js?v=155','fontkit.js?v=155','PrintLib.js?v=155')
self.onmessage=async({data:{id,args}})=>{
 try{
  const bytes=await self.PrintLib.generate(...args)
  self.postMessage({id,bytes},[bytes.buffer])
 }catch(error){self.postMessage({id,error:String(error.message||'pdf')})}
}

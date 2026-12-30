import {privateData} from './policy.ts'
import {publicText,presentation,oneSentence,researchRules,webOptions,webAnswer,webCalls,sourceUrl,searchMicros} from './webSearch.ts'
type Data=Record<string,any>
type Rpc=(cmd:string,p:Data)=>Promise<Data>
export const imageModels=['gpt-image-2.6-flare','gpt-image-2.6-sunburst']
export type ImageCall=(path:string,body:Data|FormData,ms:number)=>Promise<Data>
const mini='gpt-5.4-mini'
export function resources(rpc:Rpc,actor:Data,ticket:string,product:string,api:string){
 const log:Data[]=[]
 async function run(tool:'web'|'image',path:string,body:Data|FormData,ms:number){
  const form=body instanceof FormData,model=String(form?body.get('model'):body.model)
  const visible=String(form?body.get('prompt'):body.prompt??body.input)
  if(!api||!ticket||!visible.trim()||privateData(visible)||publicText(visible)!==visible)throw Error('private')
  if(tool==='image'&&(!actor.token||!imageModels.includes(model)||!['images/generations','images/edits'].includes(path)))throw Error('member')
  const h=await rpc('hold',{...actor,ticket,tool,model,product})
  if(!h.call)throw Error(h.err||'budget')
  const res=await fetch('https://api.openai.com/v1/'+path,{method:'POST',headers:{Authorization:'Bearer '+api,...(form?{}:{'Content-Type':'application/json'})},body:form?body:JSON.stringify(body),signal:AbortSignal.timeout(Math.max(1,Math.floor(ms)))})
  const d=await res.json()
  const rejected=[400,403,404,429].includes(res.status)&&!!d.error&&!d.usage
  const usage=d.usage||{},inc=rejected?0:usage.input_tokens,out=rejected?0:usage.output_tokens
  if(![inc,out].every(n=>Number.isSafeInteger(n)&&n>=0)||(!rejected&&inc+out===0))throw Error('provider')
  const calls=tool==='web'?(d.output||[]).filter((x:Data)=>x.type==='web_search_call').length:0
  const detail=usage.input_tokens_details||{}
  const pixels=Number.isSafeInteger(detail.image_tokens)?Math.min(inc,Math.max(0,detail.image_tokens)):form?inc:0
  // Round up. Do not discount caching without a verified pricing breakdown.
  const micro=Math.ceil(tool==='web'?calls*searchMicros+inc*0.75+out*4.5:pixels*8+(inc-pixels)*5+out*30)
  const ack=await rpc('record',{...actor,ticket,call:h.call,inc,out,micro})
  if(ack.err)throw Error('paused')
  log.push({model,stage:tool==='web'?'web_search':'image',inc,out,calls,units:micro*1000,reported:true})
  if(!res.ok){
   const code=d.error?.code||d.error?.type||'provider'
   if(/safety|moderation|policy/.test(code))throw Error('safety')
   if(tool==='image'&&rejected&&[403,404].includes(res.status))return {error:code,status:res.status}
   throw Error(tool==='web'?'web':'provider')
  }
  return d
 }
 async function search(query:string,lang:string,ms:number,kind='',summary=false,request=''){
  const safe=publicText(query).trim()
  if(!safe||safe!==query.trim()||safe.length>1300||privateData(safe))throw Error('private')
  const date=new Date().toLocaleDateString('pt-BR',{timeZone:'America/Manaus'})
  const style=presentation(request)
  const rules=summary?' Devolva somente síntese factual de até 320 palavras, com citações.':kind==='xlsx'?' Devolva tabelas Markdown com título ## por aba e citações nativas.':kind?' Entregue documento em Markdown com # título e ## seções.':' Use Markdown legível.'
  const d=await run('web','responses',{model:mini,store:false,input:safe,instructions:'Data de referência '+date+'. Responda em '+lang+'.'+researchRules+rules+(request?style.instructions:''),reasoning:{effort:'low'},...webOptions(actor.token?2:1),max_output_tokens:summary?1400:actor.token?4200:1000},ms)
  if(!d.model?.startsWith(mini)||!webCalls(d).length||d.status!=='completed')throw Error('web')
  const text=webAnswer(d,lang,kind==='xlsx'),sources:string[]=[]
  for(const o of d.output||[])for(const part of o.content||[])for(const a of part.annotations||[]){
   const url=a.type==='url_citation'&&sourceUrl((a.url_citation||a).url)
   if(url&&url.length<=990&&!sources.includes(url)&&sources.length<10)sources.push(url)
  }
  if(!text||!sources.length)throw Error('web')
  return {text:style.one&&!kind?oneSentence(text,lang):text,sources,model:mini}
 }
 return {search,image:((path,body,ms)=>run('image',path,body,ms)) as ImageCall,log}
}

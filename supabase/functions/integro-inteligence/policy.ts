import {streamed} from './studio.ts'
type Data=Record<string,any>
type Rpc=(cmd:string,p:Data)=>Promise<Data>
const mini='gpt-5.4-mini',astra='gpt-6-astra'
export const approved=[mini,'gpt-5.4-nano','gpt-5.6-luna','gpt-5.6-terra','gpt-4.1-mini','gpt-4.1-nano',astra,'gpt-6-luna','gpt-6-sol','gpt-6.1-sol']
export function choose(text:string,kind:string,critical:boolean,legacy=false){
 const t=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 let model=mini,effort='low',priority='normal'
 if(critical||/\b(artigo cientifico|dissertacao|tese de|revisao sistematica|demonstracao rigorosa|prove que)\b/.test(t)||['audit','article'].includes(kind)){
  model=astra;effort='high';priority='critical'
 }else if(/\b(integral|integrais|derivad[ao]s?|sistema de equacoes|calculo diferencial|otimizacao|regressao linear)\b/.test(t)){
  model='gpt-6-sol';effort='high';priority='medium'
 }else if(/\b(auditoria|analise multidisciplinar|revisao tecnica)\b/.test(t)){
  model='gpt-6.1-sol';effort='high';priority='medium'
 }else if(/\b(analise detalhada|avalie criticamente|compare em detalhes)\b/.test(t)){
  model='gpt-6-luna';effort='medium'
 }else if(['layout','sheet','xlsx','docx','pdf','research'].includes(kind)||t.length>1500){
  model='gpt-5.6-terra';effort='medium'
 }else if(['worksheet','pedagogy'].includes(kind)||/\b(exercicios|questoes|prova|aula|gabarito)\b/.test(t)){
  model='gpt-5.6-luna';effort='medium'
 }else if(t.length<480&&/^(extraia|separe|classifique|identifique)\b/.test(t))model='gpt-4.1-nano'
 else if(t.length<650&&/^(corrija|revise a ortografia|traduza)\b/.test(t))model='gpt-4.1-mini'
 else if(t.length<100&&/^(oi|ola|bom dia|boa tarde|boa noite|obrigad[ao]|defina)\b/.test(t))model='gpt-5.4-nano'
 const load=(t.match(/\b(justifique|demonstre|compare|analise|deduza|estime|calcule|avalie|explique|comprove|resolva|verifique|corrija|confronte|critique)\b/g)||[]).length+Math.min(3,(t.match(/[?;\n]/g)||[]).length)+(t.length>1800?2:0)
 if(!legacy&&priority==='normal'&&load>=3){
  if(load>=6){model='gpt-6-sol';effort='high';priority='medium'}
  else if(effort==='low'){model='gpt-5.6-terra';effort='medium'}
 }
 if(legacy)model=astra
 return {model,effort,priority,legacy}
}
export function privateData(text:string){
 return /\b(?:\d{3}\.?\d{3}\.?\d{3}-?\d{2}|[\w.+-]+@[\w.-]+\.[a-z]{2,})\b|\b(?:cpf|rg|nome do aluno|matr[ií]cula do aluno|laudo m[eé]dico|data de nascimento|telefone do respons[aá]vel)\s*[:=\t]\s*[^\s,;]+/i.test(text)
}
export const gateErrors=['quota','daily','paidOff','paused','private','busy','length','budget','web','member']
export function gateway(rpc:Rpc,actor:Data,ticket:string,product:string,choice:ReturnType<typeof choose>,api:string,available=Number.MAX_SAFE_INTEGER){
 let last='',stopped='',fallbackUsed=false,remaining=Number.isSafeInteger(available)?available:0
 async function send(body:Data,ms:number,functions:Data[]=[],emit?:(s:string)=>void){
  if(!api||body.tools?.length||body.tool_choice||!ticket)throw Error('paidOff')
  if(stopped)throw Error(stopped)
  const stop=(err:string):never=>{stopped=err;throw Error(err)}
  const until=Date.now()+ms
  const serialized=JSON.stringify(body.input)
  const visible=serialized.replace(/data:image\/[^"]+/g,'')
  if(privateData(visible)||privateData(String(body.instructions||'')))return stop('private')
  const images=(serialized.match(/"type":"input_image"/g)||[]).length
  const plan=body.text?.format?.name==='plan'
  const preferred=fallbackUsed&&last?last:plan&&!choice.legacy?mini:choice.model
  const backup=preferred===mini?'gpt-4.1-mini':mini
  const routes=choice.legacy||fallbackUsed?[preferred]:[preferred,backup]
  for(const model of routes){
   if(functions.some(f=>f.type!=='function'||!f.strict||!['criar_imagem','consultar_web','preparar_arquivo'].includes(f.name)))return stop('input')
   const opt:Data={...body,model,store:false}
   if(emit)opt.stream=true
   if(functions.length)Object.assign(opt,{tools:functions,tool_choice:'auto',parallel_tool_calls:false})
   if(model.startsWith('gpt-4.1'))delete opt.reasoning
   else opt.reasoning={effort:plan?'low':model===preferred?choice.effort:'medium'}
   const output=Number(body.max_output_tokens)
   if(!Number.isSafeInteger(output)||output<1||output>40000) return stop('length')
   const bytes=new TextEncoder().encode(JSON.stringify(opt).replace(/data:image\/[^"]+/g,'')).length
   const overhead=bytes+2048+images*12000
   opt.max_output_tokens=Math.min(output,remaining-overhead)
   if(opt.max_output_tokens<Math.min(output,512))return stop('quota')
   // Reserve first. An unsuccessful hold creates no call and debits nothing.
   const hold=()=>rpc('hold',{...actor,ticket,model,qty:overhead+opt.max_output_tokens,product,priority:choice.priority})
   let h=await hold()
   if((h.err==='quota'||h.err==='daily')&&opt.max_output_tokens>4096&&!(h.err==='daily'&&model.startsWith('gpt-6')&&routes.length>1)){
    opt.max_output_tokens=4096
    h=await hold()
   }
   if(h.err==='daily'&&model===preferred&&preferred.startsWith('gpt-6')&&routes.length>1)continue
   if(!h.call)return stop(h.err||'paused')
   if(model!==preferred)fallbackUsed=true
   let r:Response
   try{r=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+api,'Content-Type':'application/json'},body:JSON.stringify(opt),signal:AbortSignal.timeout(Math.max(1,Math.floor(until-Date.now())))})}
   catch{return stop('provider')}
   const d=emit?await streamed(r,emit):await r.json().catch(()=>({}))
   const rejected=[400,403,404,429].includes(r.status)&&!!d.error&&!d.usage
   const inc=rejected?0:d.usage?.input_tokens,out=rejected?0:d.usage?.output_tokens
   if(![inc,out].every(x=>Number.isSafeInteger(x)&&x>=0)||(!rejected&&inc+out===0))return stop('provider')
   const ack=await rpc('record',{...actor,ticket,call:h.call,inc,out})
   if(ack.err)return stop('paused')
   remaining-=inc+out
   if(!r.ok){
    if(/policy|moderation|safety/i.test(d.error?.code||''))return stop('safety')
    if(!rejected||model!==preferred||routes.length===1)return stop('provider')
    continue
   }
   if(!d.model?.startsWith(model))return stop('provider')
   last=model
   return d
  }
  return stop('daily')
 }
 return {send,get model(){return last},get error(){return stopped}}
}

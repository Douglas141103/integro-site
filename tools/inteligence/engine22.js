import {calculate} from './math21.ts'
const text=(x,n=600)=>typeof x==='string'&&x.length<=n
const valid=(s,n)=>text(s,n)&&!!s.trim()
const same=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ')
export const tableTypes=['registros','calculadora','tarefas']
export function parse22(raw){
 if(typeof raw!=='string'||raw.length>120000||!raw.trimStart().startsWith('{'))return
 try{
  const d=JSON.parse(raw)
  if(!valid(d.titulo,150))return
  if(d.versao==='estudo22'){
   if(![d.antes,d.depois].every(a=>Array.isArray(a)&&a.length<=8&&a.every(x=>valid(x,180))))return
   if(!Array.isArray(d.questoes)||!d.questoes.length||d.questoes.length>12)return
   for(const q of d.questoes){
    if(![q.pergunta,q.conceito,q.analogia,q.pista,q.explicacao,q.transferencia].every(x=>valid(x,1800)))return
    if(!Array.isArray(q.opcoes)||q.opcoes.length!==4||!q.opcoes.every(x=>valid(x))||new Set(q.opcoes.map(same)).size!==4||!Number.isInteger(q.certa)||q.certa<0||q.certa>3)return
   }
   return d
  }
  if(d.versao!=='ferramenta22'||![...tableTypes,'agenda','jogo'].includes(d.tipo))return
  if(![d.descricao,d.alerta,d.resultado].every(x=>text(x,1500))||!text(d.expressao,180)||!Array.isArray(d.linhas)||d.linhas.length>300||!Array.isArray(d.campos))return
  const columns=d.tipo==='agenda'?4:d.tipo==='jogo'?2:d.campos.length
  if(!columns||columns>8||d.campos.length>8)return
  if(!d.campos.every(c=>valid(c.nome,100)&&['texto','numero','data'].includes(c.tipo)&&text(c.inicial)))return
  if(!d.linhas.every(row=>Array.isArray(row)&&row.length===columns&&row.every(v=>text(v,1200))))return
  if(d.tipo==='calculadora'&&!d.expressao.trim())return
  return d
 }catch{}
}
export function formula(d,values){
 const exp=d.expressao.toLowerCase().trim()
 if(!exp||exp.length>180||/[^0-9v\s.sqrt()+*/^-]/.test(exp)||/\d\s+[v\d]|v\d\s*[\d(v]|[\d)]\s*v/.test(exp))throw Error('Use números, v1 a v8, parênteses e operações aritméticas.')
 return calculate(exp.replace(/v([1-8])/g,(_,i)=>{
  if(d.campos[i-1]?.tipo!=='numero')throw Error('A fórmula usa um campo que não é numérico.')
  const v=String(values[i-1]??'').replace(',','.').trim()
  if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v))throw Error('Preencha os valores numéricos.')
  return '('+v+')'
 }))
}
// A cor de uma aresta professor–turma representa o horário. Uma cadeia
// alternada libera uma cor comum sem criar sobreposição em outro vértice.
export function schedule(rows,days=5,slots=5){
 if(!Number.isInteger(days)||!Number.isInteger(slots)||days<1||days>7||slots<1||slots>10)throw Error('Confira os dias e tempos.')
 const max=days*slots,people=new Map(),classes=new Map(),items=[]
 function vertex(map,title){
  const key=same(title)
  if(!key)throw Error('Preencha professor, turma e disciplina.')
  if(!map.has(key))map.set(key,{title:title.trim(),busy:new Map()})
  return map.get(key)
 }
 const colors=Array.from({length:max},(_,i)=>i%days*slots+Math.floor(i/days))
 for(const [name,group,subject,n] of rows){
  if(!subject.trim()||!Number.isInteger(+n)||+n<1||+n>40)throw Error('Preencha a disciplina e informe de 1 a 40 aulas semanais por cadastro.')
  const a=vertex(people,name),b=vertex(classes,group)
  for(let j=0;j<+n;j++){
   for(const v of [a,b])if(v.busy.size>=max)throw Error('Conflito de carga para '+v.title+'. Há apenas '+max+' horários. Amplie a grade ou reduza a carga.')
   const avail=colors.filter(i=>!a.busy.has(i)&&!b.busy.has(i))
   const day=i=>Math.floor(i/slots)
   const score=i=>[...b.busy.values()].filter(e=>day(e.slot)===day(i)&&e.subject===subject).length
   let c=avail.sort((i,j)=>score(i)-score(j))[0]
   if(c===undefined){
    c=colors.find(i=>!a.busy.has(i))
    const other=colors.find(i=>!b.busy.has(i))
    let v=b,k=c
    const path=[]
    while(v.busy.has(k)){
     const e=v.busy.get(k);path.push(e)
     v=v===e.a?e.b:e.a;k=k===c?other:c
    }
    for(const e of path){e.a.busy.delete(e.slot);e.b.busy.delete(e.slot)}
    for(const e of path){
     e.slot=e.slot===c?other:c
     e.a.busy.set(e.slot,e);e.b.busy.set(e.slot,e)
    }
   }
   const item={a,b,subject,slot:c}
   items.push(item);a.busy.set(c,item);b.busy.set(c,item)
  }
 }
 return {items,people,classes}
}
export function place(grid,positions,capacity){
 if(!Array.isArray(positions)||positions.length!==grid.items.length)return false
 const taken=new Map()
 for(let i=0;i<positions.length;i++){
  const k=positions[i],e=grid.items[i]
  if(!Number.isInteger(k)||k<0||k>=capacity)return false
  for(const v of [e.a,e.b]){
   if(!taken.has(v))taken.set(v,new Map())
   if(taken.get(v).has(k))return false
   taken.get(v).set(k,e)
  }
 }
 for(const [v,m] of taken)v.busy=m
 grid.items.forEach((e,i)=>e.slot=positions[i]);return true
}
export function flight(v,angle,g,drag,height){
 const theta=angle*Math.PI/180,vx=v*Math.cos(theta),vy=v*Math.sin(theta)
 function xy(t){
  if(!drag)return [vx*t,height+vy*t-g*t*t/2]
  const f=-Math.expm1(-drag*t)/drag
  return [vx*f,height+vy*f+g*(f-t)/drag]
 }
 const tmax=drag?Math.log1p(vy*drag/g)/drag:vy/g
 let low=tmax,hi=1+tmax
 while(xy(hi)[1]>0&&hi<1e4)hi*=2
 for(let i=0;i<50;i++){const m=(low+hi)/2;if(xy(m)[1]>0)low=m;else hi=m}
 const points=Array.from({length:181},(_,i)=>xy(i*hi/180))
 return {points,range:xy(hi)[0],peak:xy(tmax)[1],duration:hi}
}
export function recognize(s){
 const t=same(s||'')
 if(/\b(?:nao|sem|so texto|apenas texto|somente texto|como (?:criar|fazer)|pesquise|busque|em (?:pdf|xlsx|word|excel|python|javascript|html)|codigo|roteiro)\b/.test(t))return ''
 if(/^(?:por favor[ ,]*)?(?:crie|gere|monte|faca|desenvolva|construa|prepare|quero|preciso de)\b/.test(t)){
  if(/\b(?:ferramenta (?:interativa|para|de)|calculadora (?:interativa|para|de)|gerador de horarios|grade (?:de horarios|horaria)|horario escolar interativo|aplicativo interativo|jogo de (?:cartoes|perguntas)|checklist interativo|controle interativo)\b/.test(t))return 'ferramenta22'
  if(/\b(?:estudo adaptativo|trilha adaptativa|pratica adaptativa)\b/.test(t))return 'estudo22'
 }
 return ''
}

import phrases from './phrases.txt'
const codes=['pt-BR','es','de','en'],table=new Map(phrases.trim().split(/\r?\n/).filter(Boolean).map(l=>{const cells=l.split('|');return [cells[0],cells]}))
const url=new URL(location.href),auth=new URLSearchParams(url.hash.slice(1))
export let proof=auth.get('access_token')||'',purpose=url.searchParams.get('ii')
export function forgetProof(){proof=''}
if(proof||auth.has('error'))history.replaceState(null,'',url.pathname)
let stored
try{stored=localStorage.getItem('ii.lang')}catch{}
const chosen=url.searchParams.get('lang')||stored
export let lang=codes.includes(chosen)?chosen:'pt-BR'
export function tr(v){
 if(!v)return v
 const row=table.get(v.trim())
 return row?v.replace(v.trim(),row[codes.indexOf(lang)]||row[0]):v
}
const originals=new WeakMap()
function apply(node){
 if(node.nodeType===3){
  if(!node.parentElement||node.parentElement.closest('.prose,.ask,code,.elide,.recent span,.raw,script,style,option'))return
  let source=originals.get(node)
  if(!source&&table.has(node.data.trim())){source=node.data;originals.set(node,source)}
  if(source&&node.data!==tr(source))node.data=tr(source)
 }else if(node.nodeType===1){
  if(node.matches('.prose,.ask,script,style,code,option,.raw'))return
  for(let attr of ['placeholder','aria-label','title','alt']){
   const v=node.getAttribute(attr)
   if(!v)continue
   let map=originals.get(node)||{}
   if(table.has(v))map[attr]=v
   if(map[attr]&&v!==tr(map[attr]))node.setAttribute(attr,tr(map[attr]))
   originals.set(node,map)
  }
  for(const c of node.childNodes)apply(c)
 }
}
export function language(value=lang){
 if(codes.includes(value))lang=value
 document.documentElement.lang=lang
 window.IntegroApp?.language?.(lang)
 const select=document.querySelector('#language')
 select.value=lang
 try{localStorage.setItem('ii.lang',lang)}catch{}
 apply(document.body)
}
export function translateUI(){
 language()
 const observe=new MutationObserver(events=>{
  for(let e of events)if(e.type==='attributes')apply(e.target);else for(let c of e.addedNodes)apply(c)
 })
 observe.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['placeholder','aria-label','title','alt']})
}

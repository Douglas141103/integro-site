import {prepareApps,editor,normalize} from './core23.js'
import {notice} from './ui22.js'
import {PDFDocument,rgb,StandardFonts} from 'pdf-lib'
const p=document.getElementById('local')
const {model,slot}=JSON.parse(document.getElementById('modelo').textContent)
const key='integro.local.'+slot
async function save(data,ext,name){
 const file=name.replace(/[^\p{L}\p{N} -]/gu,'').slice(0,68)||'App'
 if(window.LocalFile){
  let s=''
  for(let i=0;i<data.length;i+=16384)s+=String.fromCharCode(...data.subarray(i,i+16384))
  window.LocalFile.save(btoa(s),ext,file)
 }else{
  const a=document.createElement('a')
  const url=URL.createObjectURL(new Blob([data],{type:{pdf:'application/pdf',json:'application/json',csv:'text/csv'}[ext]}))
  a.href=url;a.download=file+'.'+ext;document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
 }
}
prepareApps({save,pdf:async()=>({PDFDocument,rgb,StandardFonts})})
let initial=model,warning=false
try{
 const local=JSON.parse(localStorage.getItem(key))
 if(local&&local.tipo===model.tipo){
  const data=normalize(local)
  const compatible=data.campos.length===model.campos.length&&data.campos.every((v,i)=>v.tipo===model.campos[i].tipo)
  if(compatible){
   initial={...model,linhas:data.linhas,done:data.done,pos:data.pos,tempos:data.tempos,dias:data.dias}
   if(local.edition===model.edition)initial=data
  }else{initial=data;warning=true}
 }
}catch{warning=true}
if(warning)notice(p,'Confira os dados locais e salve uma cópia em JSON antes de atualizar.')
editor(p,initial,{auto:true,portable:true,persist(data){
 try{localStorage.setItem(key,JSON.stringify({...data,edition:model.edition}))}catch{throw Error('Armazenamento indisponível. Exporte os registros em JSON antes de sair.')}
}})


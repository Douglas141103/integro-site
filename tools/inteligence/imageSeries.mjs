// Opt in only on a creation request with a counted image noun, or in image mode.
export function imageSeriesIntent(text, imageMode=false) {
 const normalized=text.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 const words={dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,onze:11,doze:12,treze:13,catorze:14,quatorze:14,quinze:15,dezesseis:16,dezessete:17,dezoito:18,dezenove:19,vinte:20}
 const result=/(?:^|[\s,:;])([0-9]+|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|catorze|quatorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte)\s*(?:(?:novas?|novos?|diferentes|outras?|outros?|belas?|lindas?|distintas?|mais)\s+){0,2}(imagens|imagem|ilustracoes|fotos|fotografias|desenhos|artes|figuras|retratos|quadros|posteres|cartazes|banners|logos|logotipos|logomarcas|avatares|capas|images|pictures|photos|illustrations|imagenes|ilustraciones|bilder|variacoes|versoes)\b/.exec(normalized)
 if(!result)return 1
 const prefix=normalized.slice(0,result.index).trim().replace(/^[@\s]+/,'')
 // Never treat the number of subjects, reference photos, pages or questions as a batch.
 const command=prefix.replace(/^criar imagem\b[\s,:-]*/,'').replace(/[,!.:]+/g,' ').replace(/\s+/g,' ').trim()
 const direct=/^(?:(?:ola|oi|chat|intelligence|por favor|agora|voce pode|pode|poderia|me|eu|que voce|para mim|pra mim|favor|quero que voce|preciso que voce|gostaria que voce|por gentileza|please) )*(?:cri[ae]r?|ger[ae]r?|faca|faz|fazer|quero|produza|desenh[ae]r?|ilustre|monte|elabore|preciso de|gostaria de|envie|mande|de|create|generate|draw|make|crea|genera|erstelle)(?: (?:por favor|para mim|pra mim|mais|agora|apenas|exatamente|me|criar|gerar|fazer|as|os|uma serie de|um conjunto de|uma sequencia de|uma colecao de|outras|novas|mais uma serie de|no total|somente|tambem))*$/
 if(command&&!direct.test(command)&&!(imageMode&&/^(?:mais|outras|somente|apenas|exatamente|uma serie de|uma sequencia de|um conjunto de)$/.test(command)))return 1
 if(/^(?:variacoes|versoes)$/.test(result[2])&&!imageMode&&!/\b(?:imagem|foto|desenho|logo|arte|cartaz|ilustracao)\b/.test(normalized))return 1
 if(/\b(?:pdf|docx|xlsx|word|planilha|powerpoint|slides|por segundo|por pagina|em uma (?:so|unica)|em um (?:so|unico)|na mesma (?:imagem|pagina)|no mesmo (?:quadro|arquivo)|por favor nao)\b/.test(normalized))return 1
 if(/\b(?:nao gere|nao crie|nao faca|nao desenhe|nao quero|em uma imagem|em uma colagem|em um mosaico|em uma montagem|ou mais|ou menos)\b/.test(normalized))return 1
 const count=words[result[1]]??Number(result[1])
 return count>=2?count:1
}

export async function generateImageSeries(count, request, ui) {
 const {log,call,box,scroll,errors}=ui
 let stop=false,done=0
 const phase=document.createElement('div')
 phase.className='phase imageSeries'
 phase.style.cssText='flex-wrap:wrap;gap:10px;padding:14px 0;color:inherit'
 const status=document.createElement('span')
 status.setAttribute('role','status')
 status.style.cssText='flex:1;min-width:125px;font-weight:600'
 const cancel=document.createElement('button')
 cancel.type='button';cancel.className='secondary';cancel.textContent='Parar após esta'
 cancel.style.cssText='padding:9px 12px;border-radius:14px;border:1px solid #859e97'
 const meter=document.createElement('progress')
 meter.max=count;meter.value=0;meter.setAttribute('aria-label','Imagens concluídas')
 meter.style.cssText='width:100%;height:6px;accent-color:#14765e'
 const note=document.createElement('span')
 note.style.cssText='width:100%;font-size:12px;line-height:1.45'
 note.textContent='Cada imagem usa sua franquia. Mantenha a conversa aberta.'
 phase.append(status,cancel,meter,note)
 cancel.onclick=()=>{stop=true;cancel.disabled=true;cancel.textContent='Parando…';note.textContent='A imagem em andamento será concluída.'}
 const lines=request.split(/(?:^|\s)(?:\d{1,2}[.)\-:]\s+|[•-]\s+)/).slice(1)
 let timer
 try{
  for(let i=1;i<=count&&!stop&&ui.current();i++){
   const item=lines.length===count&&lines[i-1].length<700?' Item desta imagem: '+lines[i-1].trim():''
   const prompt='Imagem '+i+'/'+count+' — '+request+'\nGere só a imagem '+i+' da série, sem colagem ou numeração. Siga a ordem dos temas ou varie a composição mantendo o estilo.'+item
   if(prompt.length>8000)throw Error(errors.length)
   status.textContent='Gerando imagem '+i+' de '+count+'…'
   cancel.hidden=i===count
   log.append(phase)
   if(i===1)scroll()
   const controller=new AbortController()
   timer=setTimeout(()=>controller.abort(),150000)
   const data=await call(prompt,controller.signal)
   clearTimeout(timer)
   if(!ui.current())return
   if(!data?.picture||!data.thread||!data.turn||typeof data.answer!=='string'||!data.usage)throw Error(errors.service)
   const follow=phase.getBoundingClientRect().top<window.innerHeight && phase.getBoundingClientRect().bottom>0
   ui.show(data,prompt,i,count)
   done++;meter.value=done
   log.append(phase)
   if(follow){
    scroll()
    const lastImage=phase.previousElementSibling?.querySelector('img.result')
    if(lastImage&&!lastImage.complete){
     const scroller=log.closest('#conversation'),offset=scroller?.scrollTop
     lastImage.addEventListener('load',()=>{
      if(ui.current()&&phase.isConnected&&scroller&&Math.abs(scroller.scrollTop-offset)<3)scroll()
     },{once:true})
    }
   }
   if(data.usage.balance===0&&i<count&&!stop)throw Error(errors.quota)
  }
  if(!ui.current())return
  status.textContent=stop&&done<count?'Pedido interrompido. '+done+' de '+count+' concluídas.':done+' imagens prontas.'
  cancel.remove();note.remove()
 }catch(err){
  if(!ui.current())return
  if(!done){phase.remove();box.remove();ui.restore()}
  else{
   status.textContent=done+' de '+count+' concluídas. Geração interrompida.'
   cancel.remove();note.textContent=err.message
  }
  ui.error(err)
 }finally{
  clearTimeout(timer)
  ui.finish(done)
 }
}

// The text and the original Markdown remain untouched. Only an explicit action invokes AI.
const css=document.createElement('style')
css.textContent=String.raw`
#turns .prose strong.gTerm{cursor:help;text-decoration:underline dotted #16755d99;text-underline-offset:.23em;text-decoration-thickness:1px;text-decoration-skip-ink:auto;-webkit-tap-highlight-color:#c1edd9;scroll-margin-block:30px}
#turns .prose strong.gTerm:hover,#turns .prose strong.gTerm[aria-expanded=true]{background:#d4f4e7;text-decoration-color:currentColor;border-radius:3px}
#turns .prose strong.gTerm:focus-visible{outline:2px solid #087558;outline-offset:3px;border-radius:3px}
#gTip{position:fixed;z-index:1400;box-sizing:border-box;padding:12px 15px 13px;border:1px solid #b8ded2;border-radius:16px;box-shadow:0 6px 25px #00251c24,0 1px 4px #00251c0f;background:white;color:#163630;overflow-wrap:anywhere;font:450 14px/1.48 Inter,system-ui,sans-serif;text-align:left;letter-spacing:0;isolation:isolate}
#gTip[hidden]{display:none!important}
#gTip:before{content:'';position:absolute;left:var(--pin);width:10px;height:10px;background:white;border:solid #b8ded2;border-width:1px 0 0 1px;transform:translateX(-50%) rotate(45deg);top:-6px}
#gTip[data-place=above]:before{top:auto;bottom:-6px;transform:translateX(-50%) rotate(225deg)}
#gTip .gScroll{max-height:var(--room,210px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
#gTip .gHead{min-height:23px;display:flex;align-items:center;gap:7px;padding-right:28px;color:#00644e}
#gTip .gHead svg{width:18px;height:18px;flex:none;color:#09795c}
#gTip .gName{font:750 16px/1.22 Manrope,system-ui,sans-serif;letter-spacing:-.3px}
#gTip .gText{margin:5px 0 0;white-space:normal;line-height:1.48;font-size:14px;color:#183c33}
#gTip .gLabel{display:block;color:#42685d;font:550 11px/1.3 Inter,system-ui,sans-serif;margin-top:7px}
#gTip .gX{position:absolute;right:6px;top:5px;display:grid;place-items:center;border:0;width:36px;height:36px;padding:0;color:#245b4e;border-radius:12px;cursor:pointer;background:white}
#gTip .gX svg{width:16px;height:16px}
#gTip .gX:hover,#gTip .gX:focus-visible{background:#e5f4ed}
#gTip .gAgain{padding:5px 8px;background:#e6f6ee;border:none;border-radius:8px;color:#00654d;font:650 13px/1.45 Inter,system-ui,sans-serif;cursor:pointer;margin-top:7px}
#gTip .gAgain[hidden]{display:none}
#gTip[data-place=side]:before{display:none}
@media print{#gTip{display:none!important}#turns .prose strong.gTerm{text-decoration:none}}
`
document.head.append(css)
const strings={
 'pt-BR':['Ver definição','Fechar definição','Consultando a IA…','Definição por IA','Tentar de novo','Não consegui definir o termo agora.','Aguarde a resposta em andamento.','Sem saldo para consultar a IA.','Sem conexão. Tente quando estiver online.','Definição local','O trecho não traz contexto suficiente.','Este trecho contém dados pessoais.','Usa a cota do chat'],
 en:['Show definition','Close definition','Asking AI…','AI definition','Try again','Definition unavailable.','Wait for the current reply.','No AI quota available.','You are offline.','Offline definition','Not enough context.','This passage contains personal information.','Uses chat quota'],
 es:['Ver definición','Cerrar definición','Consultando a la IA…','Definición por IA','Reintentar','Definición no disponible.','Espera la respuesta actual.','No hay saldo para IA.','Sin conexión.','Definición local','Falta contexto.','El texto contiene datos personales.','Usa la cuota del chat'],
 de:['Definition anzeigen','Definition schließen','KI wird gefragt…','KI-Definition','Erneut versuchen','Definition nicht verfügbar.','Bitte warte auf die Antwort.','Kein KI-Guthaben.','Offline.','Lokale Definition','Zu wenig Kontext.','Der Text enthält persönliche Daten.','Nutzt das Chatkontingent']
}
const offline=new Map([
 ['politeísta','Que acredita em vários deuses, como os antigos egípcios, que cultuavam Rá e Ísis.'],
 ['politeísmo','Crença em vários deuses.'],['monoteísta','Que acredita na existência de um único deus.'],
 ['monoteísmo','Crença em um único deus.'],['faraó','Título do governante do Egito antigo.'],
 ['mumificação','Processo de conservação de um corpo após a morte.'],
 ['fotossíntese','Processo pelo qual plantas, algas e algumas bactérias usam a energia da luz para produzir matéria orgânica.'],
 ['evaporação','Passagem de um líquido para o estado gasoso pela sua superfície.'],
 ['condensação','Passagem de uma substância do estado gasoso para o líquido.']
])
const egypt=new Map([['rá','Deus do Sol na religião do Egito antigo.'],['ísis','Deusa egípcia ligada à maternidade, à proteção e à magia.'],['osíris','Deus egípcio associado ao mundo dos mortos e à renovação da vida.'],['hórus','Deus egípcio associado ao céu e à realeza.'],['anúbis','Deus egípcio ligado à mumificação e aos ritos funerários.']])
const clean=s=>s.replace(/\s+/g,' ').trim()
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
function passage(node,term){
 const block=node.closest('li,p,td,th,blockquote')||node
 const range=document.createRange()
 range.setStart(block,0);range.setEndBefore(node)
 const left=clean(range.toString()).slice(-145)
 range.setStartAfter(node);range.setEnd(block,block.childNodes.length)
 const right=clean(range.toString()).slice(0,165)
 const root=node.closest('.prose')
 let header=''
 for(const h of root.querySelectorAll('h1,h2,h3,h4')){
  if(!(h.compareDocumentPosition(node)&Node.DOCUMENT_POSITION_FOLLOWING))break
  header=clean(h.textContent).slice(0,55)
 }
 const previous=block.closest('ol,ul')?.previousElementSibling
 if(previous?.matches('p'))header=clean(previous.textContent).slice(-85)
 return [header,left,term,right].filter(Boolean).join(' ').replace(/\s+([,.;!?])/g,'$1')
}
function part(p,tag,cls){
 const e=document.createElement(tag);e.className=cls;p.append(e);return e
}
export function glossary({chat,lang,query,busy}){
 const pop=part(document.body,'div','raw');pop.hidden=true;pop.id='gTip'
 pop.setAttribute('role','dialog');pop.setAttribute('aria-modal','false')
 pop.setAttribute('aria-labelledby','gName');pop.setAttribute('aria-describedby','gText')
 const sc=part(pop,'div','gScroll'),head=part(sc,'div','gHead')
 head.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"><path d="M12 6Q8 3 2 4v14q6-1 10 2 4-3 10-2V4q-6-1-10 2v14"/></svg>'
 const name=part(head,'span','gName');name.id='gName'
 const content=part(sc,'div','gText');content.id='gText';content.setAttribute('role','status');content.setAttribute('aria-live','polite')
 const source=part(sc,'small','gLabel')
 const retry=part(sc,'button','gAgain'),x=part(pop,'button','gX')
 x.type=retry.type='button'
 x.innerHTML='<svg aria-hidden="true" viewBox="0 0 20 20" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 4l12 12M16 4L4 16"/></svg>'
 let current=null,scrollAtOpen=0,epoch=0,session=0,queue=Promise.resolve()
 const cache=new Map()
 const labels=()=>strings[lang()]||strings['pt-BR']
 const close=(back=false)=>{
  if(!current)return false
  const n=current;current=null;epoch++
  pop.hidden=true;n.setAttribute('aria-expanded','false');n.removeAttribute('aria-controls')
  if(back&&n.isConnected)n.focus({preventScroll:true})
  return true
 }
 const reset=()=>{close();session++;cache.clear()}
 function place(){
  if(!current?.isConnected)return close()
  const view=window.visualViewport,area=chat.getBoundingClientRect()
  const top=Math.max(view?.offsetTop||0,area.top)+7
  const bottom=Math.min((view?.height||innerHeight)+(view?.offsetTop||0),area.bottom)-7
  const left=Math.max(view?.offsetLeft||0,area.left)+9
  const right=Math.min((view?.width||innerWidth)+(view?.offsetLeft||0),area.right)-9
  const r=current.getBoundingClientRect()
  if(r.bottom<top-8||r.top>bottom+8||right-left<80)return close()
  const w=Math.min(304,right-left),mid=r.left+r.width/2
  const pos=clamp(mid-w/2,left,right-w)
  pop.style.width=w+'px';pop.style.left=pos+'px'
  pop.style.setProperty('--pin',clamp(mid-pos,20,w-20)+'px')
  const above=r.top-top-11,below=bottom-r.bottom-11
  pop.style.setProperty('--room','210px')
  const natural=pop.offsetHeight
  // Keep the next lines and subsequent terms available for reading.
  const up=above>=natural||(below<natural&&above>below)
  const available=up?above:below
  if(available<91&&Math.max(r.left-left,right-r.right)>214){
   const side=r.left-left>right-r.right
   const part=Math.min(298,(side?r.left-left:right-r.right)-12)
   pop.style.width=part+'px';pop.style.left=(side?r.left-12-part:r.right+12)+'px'
   pop.dataset.place='side';pop.style.setProperty('--room',Math.max(65,bottom-top-28)+'px')
   pop.style.top=clamp(r.top-20,top,bottom-pop.offsetHeight)+'px'
  }else{
   pop.dataset.place=up?'above':'below'
   pop.style.setProperty('--room',clamp(available-28,50,210)+'px')
   const y=up?r.top-11-pop.offsetHeight:r.bottom+11
   pop.style.top=clamp(y,(view?.offsetTop||0)+4,(view?.height||innerHeight)+(view?.offsetTop||0)-pop.offsetHeight-4)+'px'
  }
  sc.tabIndex=sc.scrollHeight>sc.clientHeight?0:-1
 }
 function show(node,keyboard=false,force=false){
  if(current===node&&!force){close();return}
  close();current=node;scrollAtOpen=chat.scrollTop
  const n=++epoch,g=session,t=labels(),language=lang()
  const term=clean(node.textContent),context=passage(node,term)
  const key=JSON.stringify([language,term,context])
  const local=language==='pt-BR'&&(offline.get(term.toLowerCase())||(/eg[ií]p|deus|deusa|fara[oó]/i.test(context)&&egypt.get(term.toLowerCase())))
  node.setAttribute('aria-expanded','true');node.setAttribute('aria-controls','gTip')
  name.textContent=term;retry.textContent=t[4];x.setAttribute('aria-label',t[1])
  pop.hidden=false;sc.scrollTop=0
  const draw=(text,label='',again=false)=>{
   if(epoch!==n||!node.isConnected)return
   content.textContent=text;source.textContent=label;source.hidden=!label;retry.hidden=!again
   sc.scrollTop=0;place()
  }
  const fail=err=>{
   if(local)return draw(local,t[9])
   const msg=({busy:6,quota:7,offline:8,unknown:10,private:11})[err]||5
   draw(t[msg],'',![7,10,11].includes(msg))
  }
  if(cache.has(key))draw(cache.get(key),t[3])
  else if(busy())fail('busy')
  else if(navigator.onLine===false)fail('offline')
  else{
   draw(t[2],t[12])
   queue=queue.then(async()=>{
    if(epoch!==n||!node.isConnected)return
    if(cache.has(key))return draw(cache.get(key),t[3])
    if(busy())return fail('busy')
    try{
     const data=await query(term,context,language)
     if(session!==g)return
     if(typeof data?.definition!=='string'||!data.definition.trim())return fail(data?.err)
     if(cache.size>=80)cache.delete(cache.keys().next().value)
     cache.set(key,data.definition);draw(data.definition,t[3])
    }catch{fail(navigator.onLine===false?'offline':'service')}
   })
  }
  if(keyboard)x.focus({preventScroll:true})
 }
 x.onclick=()=>close(true)
 retry.onclick=()=>{if(current)show(current,true,true)}
 document.addEventListener('pointerdown',e=>{if(current&&!pop.contains(e.target)&&!current.contains(e.target))close()},true)
 document.addEventListener('focusin',e=>{if(current&&!pop.contains(e.target)&&!current.contains(e.target))close()},true)
 document.addEventListener('keydown',e=>{
  if(!current)return
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true)}
  else if(e.key==='Tab'&&e.target===x&&!e.shiftKey){close(true)}
 },true)
 chat.addEventListener('scroll',()=>{if(current&&chat.scrollTop!==scrollAtOpen)close()},{passive:true})
 window.addEventListener('resize',place)
 window.visualViewport?.addEventListener('resize',place)
 window.visualViewport?.addEventListener('scroll',place)
 new MutationObserver(()=>{if(current&&!current.isConnected)close()}).observe(chat,{childList:true,subtree:true})
 function decorate(prose,x){
  if(!prose||x.picture||x.worksheet||prose.querySelector('.scard'))return
  for(const node of prose.querySelectorAll('strong')){
   const term=clean(node.textContent)
   if(term.length<2||term.length>70||term.split(' ').length>7||!/^(?=.*\p{L})[\p{L}\p{N}][\p{L}\p{M}\p{N} ’'()#+°ºª·⁺⁻\/-]+$/u.test(term))continue
   if(!node.closest('p,li,td,th,blockquote')||node.closest('a,summary,button,pre,code,h1,h2,h3,h4,h5,h6,.formula,.r-check,.r-test,.r-map,.r-recall,svg,strong strong,[contenteditable]')||node.querySelector('a,code,button,svg,math,.formula,br'))continue
   if(/^(?:exemplos?|ideia central|para pensar|conclusão|resposta|resumo|observação|confira|importante|atenção|dica|explicação|como usar|vantagens|desvantagens|passo \d+)$/i.test(term))continue
   node.classList.add('gTerm');node.setAttribute('role','button');node.tabIndex=0
   node.setAttribute('aria-haspopup','dialog');node.setAttribute('aria-expanded','false')
   node.setAttribute('aria-label',labels()[0]+' · '+term)
   node.title=labels()[0]+' · '+labels()[12]
   node.onclick=e=>{
    const sel=getSelection()
    if(sel&&!sel.isCollapsed&&sel.containsNode(node,true))return
    e.stopPropagation();show(node,e.detail===0)
   }
   node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();if(!e.repeat)show(node,true)}}
  }
 }
 return {decorate,close,reset}
}

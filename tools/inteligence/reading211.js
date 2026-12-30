// Only decorate the sanitized DOM. Copy, downloads and history keep the original.
const style=document.createElement('style')
style.textContent=`
.prose.reading{text-align:start;line-height:1.72}
.reading :is(h1,h2,h3,h4){color:#075e49;line-height:1.32;scroll-margin-top:24px}
.reading :is(h1,h2,h3,h4):first-child{margin-top:.25em}
.reading :is(ul,ol)>li::marker{color:#096447;font-weight:700}
.reading :is(p,li)>strong{color:#005f4e}
.reading .r-key{background:linear-gradient(transparent 60%,#d8f4e8 60%);box-decoration-break:clone;-webkit-box-decoration-break:clone}
.reading .r-note,.reading .r-check{--tone:#00634b;--wash:#effaf5;background:var(--wash);border-left:3px solid var(--tone);border-radius:3px 13px 13px 3px;padding:.72em 1em;margin:1em 0;text-align:start;line-height:1.6;overflow-wrap:anywhere}
.reading .r-note[data-cue=example]{--tone:#155798;--wash:#eef6ff}
.reading .r-note[data-cue=warning]{--tone:#854600;--wash:#fff6e5}
.reading .r-note[data-cue=practice],.reading .r-check{--tone:#624098;--wash:#f7f3ff}
.reading .r-note>strong:first-child{display:block;font-size:.9em;color:var(--tone);margin-bottom:.2em}
.reading .r-check{margin-top:-.8em}
.reading details>summary{font-size:.92em;font-weight:700;color:var(--tone,#076449);cursor:pointer;padding:.15em 0}
.reading .r-check p{margin:.6em 0 0}
.reading .r-tools{text-align:center;margin:-.8em 0 1.4em}
.reading button:is(.r-toggle,.r-recall){font:inherit;font-weight:650;line-height:1.4;color:inherit;border:none;background:transparent;cursor:pointer;white-space:normal;padding:0}
.reading button.r-toggle{font-size:.85em;color:#00644c;padding:.55em 1em;border-radius:22px;border:1px solid #bfdfd3}
.reading button.r-recall{width:100%;text-decoration:underline;text-underline-offset:3px}
.reading :is(h2,h3,h4)[data-cue=example]{color:#155798}
.reading :is(h2,h3,h4)[data-cue=practice]{color:#624098}
.reading :is(h2,h3,h4)[data-cue=warning]{color:#854600}
.reading .r-map{border-block:1px solid #d7eae1;margin:.8em 0 1.2em;padding:.52em 0;text-align:left}
.reading .r-map button{display:block;color:#075e49;font-size:.89em;font-weight:550;padding:.58em .6em;width:100%;text-align:left;white-space:normal;line-height:1.4;overflow-wrap:anywhere;background:transparent;border:none;cursor:pointer}
.reading .r-map button:hover,.reading .r-map button:focus-visible{background:#edf8f3;border-radius:8px}
.reading .r-flow{display:flex;align-items:center;justify-content:center;gap:8px;margin:1em 0 1.3em;line-height:1.4;text-align:center}
.reading .r-step{flex:1;min-width:0;overflow-wrap:anywhere;background:#e9f7f1;padding:.72em .5em;font-size:.9em;font-weight:650;border-radius:11px;color:#075c46}
.reading .r-step:nth-of-type(4n+3){background:#eaf3fe;color:#165189}
.reading .r-arrow{color:#0b795c;font-size:1.2em;line-height:1}
.reading .r-flow.r-stack{flex-direction:column;gap:4px}
.reading .r-stack .r-step{box-sizing:border-box;width:100%;max-width:27em}
.reading .r-stack .r-arrow{transform:rotate(90deg)}
@media(max-width:640px){
.reading .r-flow{flex-direction:column;gap:4px}
.reading .r-step{box-sizing:border-box;width:100%;max-width:27em}
.reading .r-arrow{transform:rotate(90deg)}
}
`
document.head.append(style)

function add(parent,tag,cls,text){
 const el=document.createElement(tag)
 el.className=cls
 if(text)el.textContent=text
 parent.append(el)
 return el
}
const cues=new Map([
 ['ideia central','idea'],['ideia principal','idea'],['em resumo','idea'],['síntese','idea'],
 ['exemplo','example'],['exemplo prático','example'],['na prática','example'],
 ['atenção','warning'],['erro comum','warning'],['cuidado','warning'],
 ['para pensar','practice'],['tente agora','practice'],['sua vez','practice'],
 ['confira','check'],['confira a resposta','check'],['resposta comentada','check']
])
function label(p){
 const first=p.firstChild
 if(first?.nodeName!=='STRONG'||first.children.length)return ''
 return category(first.textContent)
}
function category(value){
 const t=value.trim().toLowerCase().replace(/[:.?!]$/,'')
 return cues.get(t)||(/^exemplo(?:s)?(?:\s.{1,45})?$/.test(t)?'example':/^(pergunta de revisão|pergunta para você|pense nisso|desafio|teste seu conhecimento)/.test(t)?'practice':'')
}
function trimLabel(p){
 const next=p.firstChild.nextSibling
 if(next?.nodeType===3)next.data=next.data.replace(/^\s*[:–—-]\s*/,'')
 if(next?.nodeName==='BR')next.remove()
}
function sequence(p){
 if(p.children.length||p.textContent.length>370)return
 const steps=p.textContent.split(/\s+→\s+/).map(s=>s.trim())
 if(steps.length<2||steps.length>10||steps.some(s=>!s||s.length>48||!/[a-zÀ-ÿ]/i.test(s)||/[=<>^{}\\]/.test(s)))return
 p.replaceChildren()
 p.className='r-flow'+(steps.some(s=>s.length>23)||steps.length>4?' r-stack':'')
 for(const [i,text] of steps.entries()){
  if(i)add(p,'span','r-arrow',' → ').setAttribute('aria-hidden','true')
  add(p,'span','r-step',text)
 }
 p.setAttribute('role','list')
 const nodes=[...p.querySelectorAll('.r-step')]
 for(const item of nodes)item.setAttribute('role','listitem')
 if(steps.length<3)return
 const panel=document.createElement('div')
 panel.className='r-tools'
 p.after(panel)
 const toggle=add(panel,'button','r-toggle','Praticar sequência')
 toggle.type='button'
 let active=false
 const reset=()=>{
  active=false
  toggle.textContent='Praticar sequência'
  nodes.forEach((el,i)=>{el.textContent=steps[i]})
 }
 toggle.onclick=()=>{
  if(active)return reset()
  active=true
  toggle.textContent='Mostrar todas as etapas'
  nodes.forEach((el,i)=>{
   el.replaceChildren()
   const b=add(el,'button','r-recall','Revelar etapa '+(i+1))
   b.type='button'
   b.onclick=()=>{
    el.textContent=steps[i]
    el.tabIndex=-1;el.focus({preventScroll:true})
    if(!p.querySelector('.r-recall'))reset()
   }
  })
 }
}
export function decorateReading(x,prose,lang){
 if(!prose||x.picture||prose.querySelector('.scard')||lang!=='pt-BR')return
 const heads=[...prose.querySelectorAll(':scope > :is(h1,h2,h3,h4)')]
 const paragraphs=[...prose.querySelectorAll(':scope > p')]
 if(!heads.length&&!paragraphs.some(p=>label(p)||p.textContent.includes(' → '))&&!(prose.textContent.length>230&&prose.querySelector('strong')))return
 prose.classList.add('reading')
 for(const h of heads){
  const cue=category(h.textContent)
  if(cue)h.dataset.cue=cue
 }
 let highlights=0
 for(const p of paragraphs){
  const kind=label(p)
  if(kind==='check'&&p.previousElementSibling?.dataset.cue==='practice'&&p.textContent.slice(p.firstChild.textContent.length).replace(/^[:\s–—-]+/,'').length>1){
   const details=document.createElement('details')
   details.className='r-check'
   add(details,'summary','','Confira a resposta')
   trimLabel(p);p.firstChild.remove();p.before(details);details.append(p)
  }else if(kind&&kind!=='check'&&p.firstChild.nextSibling&&p.textContent.length<720){
   trimLabel(p);p.dataset.cue=kind;p.classList.add('r-note')
  }else{
   sequence(p)
   const strong=p.querySelector(':scope > strong')
   if(strong&&highlights<5&&strong.textContent.length<38&&!strong.children.length&&!kind){
    strong.classList.add('r-key');highlights++
   }
  }
 }
 // Optional retrieval practice taken directly from a sentence, never a guessed answer.
 if(!x.teaching&&!x.worksheet&&!prose.querySelector('.r-check,.r-tools,pre')&&
    /\b(explique|ensine|aprender|entender|estudar|estudo|como funciona|ciclo|o que [eé]|entenda|aula sobre)/i.test(x.question||'')&&
    !/\b(sem perguntas|sem exemplos|texto corrido|atividade|simulado|prova|gabarito|transcreva|copie|somente|apenas|responda diretamente)\b/i.test(x.question||'')){
  for(const p of paragraphs){
   if(p.className||p.querySelector('a,code,.formula'))continue
   const word=[...p.querySelectorAll(':scope > strong')].find(n=>/^[\p{L}][\p{L} -]{3,31}$/u.test(n.textContent.trim()))
   if(!word)continue
   const term=word.textContent.trim()
   const sentence=p.textContent.split(/(?<=[.!?])\s+/).find(t=>t.length>=38&&t.length<=190&&t.includes(term)&&t.split(term).length===2&&/[.!?]$/.test(t))
   if(!sentence)continue
   const d=add(prose,'details','r-map')
   add(d,'summary','','Teste sua memória')
   add(d,'p','','Qual termo completa a frase?')
   add(d,'p','r-note',sentence.replace(term,'_____'))
   const reveal=add(d,'details','r-check')
   add(reveal,'summary','','Revelar termo')
   add(reveal,'strong','',term)
   break
  }
 }
 const h2=heads.filter(h=>h.tagName==='H2')
 const sections=(h2.length>=3?h2:heads).filter(h=>!h.querySelector('.formula,a')&&h.textContent.trim().length>3&&h.textContent.length<=100)
 if(sections.length<3||sections.length>20||prose.textContent.length<850||x.teaching||x.worksheet)return
 const map=document.createElement('details')
 map.className='r-map'
 add(map,'summary','','Roteiro da leitura')
 for(const h of sections){
  const b=add(map,'button','',h.textContent.trim())
  b.type='button'
  b.onclick=()=>{map.open=false;h.tabIndex=-1;h.focus({preventScroll:true});h.scrollIntoView({block:'start',behavior:'instant'})}
 }
 if(heads[0]?.tagName==='H1')heads[0].after(map)
 else prose.prepend(map)
}

// Keep the final layout fixed. The edge only travels across one viewport, even
// for answers many screens high. Rendering previously saved turns skips this.
export function revealAnswer(root){
 if(!root?.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const viewport=Math.ceil(innerHeight*1.12)
 const edge=Math.min(viewport,root.offsetHeight)
 if(!edge)return
 let anim
 try{
  anim=root.animate([{clipPath:'inset(0 0 100% 0)'},{clipPath:'inset(0 0 calc(100% - '+edge+'px) 0)'}],
   {duration:Math.min(680,340+edge*.42),easing:'cubic-bezier(.24,.5,.28,1)',fill:'backwards'})
 }catch{return}
 const abort=()=>anim.cancel()
 const events=['pointerdown','wheel','keydown','touchstart']
 for(const evt of events)document.addEventListener(evt,abort,{passive:true,capture:true})
 const clean=()=>{for(const evt of events)document.removeEventListener(evt,abort,true)}
 anim.finished.then(clean,clean)
 const pending=[...root.querySelectorAll('.formula img')].slice(0,10).filter(img=>!img.complete&&img.decode)
 if(pending.length){
  anim.pause()
  Promise.race([Promise.allSettled(pending.map(img=>img.decode())),new Promise(ok=>setTimeout(ok,220))])
   .then(()=>{if(anim.playState==='paused')anim.play()})
 }
}

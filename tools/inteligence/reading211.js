import {diagrams} from './diagrams212.js'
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
.reading .r-frame{margin:1.25em 0;border:1px solid #c0dfd6;border-radius:19px;overflow:hidden;box-shadow:0 4px 16px #103f3010;background:#f6fbf9;color:#12372d;text-align:left;line-height:1.45;container-type:inline-size}
.r-caption,.r-diagram-name,.r-total{display:flex;align-items:center}
.r-caption{padding:13px 16px;gap:5px;justify-content:space-between;flex-wrap:wrap;color:#fff;background:linear-gradient(104deg,#005c46,#087457)}
.r-diagram-name{font-size:.94em;font-weight:730;gap:9px;letter-spacing:-.015em}
.r-diagram-name svg{height:21px;width:21px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.r-total{font-size:.73em;font-weight:600;padding:3px 9px;background:#ffffff23;border:1px solid #ffffff30;border-radius:20px}
.r-flow{padding:18px 16px;background:radial-gradient(#32876420 .88px,transparent 1px) 0 0/14px 14px}
.r-row{--tone:#067452;--bg:#e1f6ec;position:relative;display:grid;grid-template-columns:34px 1fr;gap:11px;align-items:center;min-width:0;isolation:isolate}
.r-row:nth-child(4n+2){--tone:#235ca2;--bg:#e8f1ff}
.r-row:nth-child(4n+3){--tone:#70439b;--bg:#f2ebfb}
.r-row:nth-child(4n){--tone:#9b4e13;--bg:#fff1de}
.r-row+.r-row{margin-top:20px}
.r-row:not(:last-child):after{content:"";position:absolute;left:16px;top:50%;width:2px;height:calc(50% + 11px);background:#89b5aa;z-index:-1}
.r-row+.r-row:before{content:"";position:absolute;left:16px;bottom:50%;width:2px;height:calc(50% + 11px);background:#89b5aa;z-index:-1}
.r-index{display:grid;place-items:center;width:34px;height:34px;color:white;background:var(--tone);border-radius:12px;font-size:13px;font-variant-numeric:tabular-nums;font-weight:750;box-shadow:0 0 0 3px #f6fbf9}
.r-step{min-width:0;position:relative;background:white;border:1px solid #d7e6e0;box-shadow:0 2px 5px #164f4210;border-radius:12px;padding:12px 14px;font-size:.93em;overflow-wrap:anywhere}
.r-row:not(:last-child) .r-step:before{position:absolute;content:"";left:calc(50% - 1px);bottom:-15px;background:#719e92;height:14px;width:2px}
.r-row:not(:last-child) .r-step:after{content:"";position:absolute;bottom:-15px;left:calc(50% - 5px);width:8px;height:8px;border:solid #719e92;border-width:0 2px 2px 0;transform:rotate(45deg);box-sizing:content-box}
.r-phrase,.r-label{font-weight:650;letter-spacing:-.01em}
.r-label{color:var(--tone)}
.r-year{display:inline-flex;padding:2px 9px;background:var(--bg);color:var(--tone);border-radius:6px;font-weight:750;font-variant-numeric:tabular-nums}
.r-body{display:block;margin-top:5px}
.r-pair{display:grid;grid-template-columns:1fr 16px 1fr;align-items:center;gap:6px;color:var(--tone);text-align:center;line-height:1.37;font-size:.94em;font-weight:650}
.r-branch{min-width:0;background:var(--bg);border-radius:8px;padding:10px 6px}
.r-plus{font-size:1.35em}
.r-frame .r-tools{margin:0;padding:10px;border-top:1px solid #d3e6df;background:#edf7f3}
.r-frame button.r-toggle{background:#fff;padding:.62em 1.15em}
.r-frame button.r-toggle:hover{background:#006747;color:#fff}
.r-frame button.r-recall{color:var(--tone);text-align:left;min-height:26px}
@container (max-width:380px){
.r-caption{padding:11px 12px}.r-flow{padding:15px 11px}.r-row{gap:9px}.r-step{padding:10px}.r-diagram-name{font-size:14px}.r-total{font-size:11px}
}
@container (max-width:300px){.r-pair{grid-template-columns:1fr;gap:2px}.r-plus{line-height:1}.r-step{padding:9px}}
@container (min-width:540px){
.r-flow{padding:24px 30px}.r-row{gap:20px}.r-step{padding:15px 18px}
.r-timeline .r-step{display:grid;grid-template-columns:minmax(100px,auto) 1fr;align-items:center;gap:15px}
.r-timeline .r-body{margin-top:0}.r-timeline .r-year{justify-self:start}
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
 ...['main idea','idea central','kerngedanke'].map(s=>[s,'idea']),
 ...['example','ejemplo','beispiel'].map(s=>[s,'example']),
 ...['attention','caution','atención','achtung'].map(s=>[s,'warning']),
 ...['think about it','para reflexionar','zum nachdenken'].map(s=>[s,'practice']),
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
export function decorateReading(x,prose,lang){
 if(!prose||x.picture||prose.querySelector('.scard'))return
 const hasDiagrams=diagrams(prose,lang)
 if(lang!=='pt-BR'&&hasDiagrams)prose.classList.add('reading')
 const heads=[...prose.querySelectorAll(':scope > :is(h1,h2,h3,h4)')]
 const paragraphs=[...prose.querySelectorAll(':scope > p')]
 if(!hasDiagrams&&!heads.length&&!paragraphs.some(p=>label(p)||p.textContent.includes(' → '))&&!(prose.textContent.length>230&&prose.querySelector('strong')))return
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
   const strong=p.querySelector(':scope > strong')
   if(strong&&highlights<5&&strong.textContent.length<38&&!strong.children.length&&!kind){
    strong.classList.add('r-key');highlights++
   }
  }
 }
 if(lang!=='pt-BR')return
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

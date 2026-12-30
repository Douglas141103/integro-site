// Read existing sanitized blocks, including older prose wrapped as TeX.
// The resulting diagram is built with text nodes. No model HTML is executed.
const make=(p,tag,cls,text)=>{
 const e=document.createElement(tag)
 e.className=cls
 if(text!=null)e.textContent=text
 p.append(e)
 return e
}
const arrow=/[↓→⇒⇓⟶⟹➜➝⤵⬇⮕]|-{1,2}>|=>/u
const date=/^((?:1\d{3}|20\d{2})(?:\s*[-–—/]\s*(?:1\d{3}|20\d{2}))?)(?:\s*[:.,)–—-]\s*|\s+)(.+)$/u
const flowTitle=/esquema|linha (?:do|de) tempo|linha cronol[oó]gica|cronologia|sequ[eê]ncia|mapa (?:mental|conceitual)|s[ií]ntese visual|fluxograma|etapas (?:de|da|do)/i
function texWords(s){
 // Accept only textual scaffolding. Preserve unmatched math/chemistry as math.
 if(/\\(?:ce|sqrt|[dt]?frac|int|lim|vec|Delta|sum|prod|infty|sin|cos|tan|log|pi|pm|times|cdot|div|lambda)\b|[_^=<>]/.test(s))return null
 let t=s.replace(/\\(?:begin|end)\{(?:array|aligned|align\*?|gathered|gather|matrix|smallmatrix)\}(?:\{[lcr| ]+\})?/g,' ')
  .replace(/\\(?:long|Long)?(?:right|Right)arrow\b|\\to\b/gi,' → ')
  .replace(/\\(?:Downarrow|downarrow)\b/g,' ↓ ')
  .replace(/\\\\(?:\[[\d.a-z-]+\])?|\\(?:quad|qquad|enspace)\b|\\[,;:! ]|[~&]/g,' ')
 for(let i=0;i<4;i++)t=t.replace(/\\(?:text|textrm|textbf|textit|mathrm|mathbf|operatorname|mbox|boxed|rm)\s*\{([^{}]*)\}/g,'$1')
 t=t.replace(/[{}]/g,'').replace(/\s+/g,' ').trim()
 return /\\/.test(t)?null:t
}
function extract(e){
 if(e.querySelector('a,sub,sup,button,details,code:not(pre>code)'))return null
 let s=''
 for(const n of e.childNodes){
  if(n.nodeName==='BR'){s+='\n';continue}
  if(n.classList?.contains('formula')){
   const words=texWords(n.title||'')
   if(!words)return null
   s+=' '+words+' '
  }else if(n.nodeType===3||/^(STRONG|EM|CODE)$/.test(n.nodeName)){
   if(n.querySelector?.('.formula,a,br'))return null
   s+=n.textContent
  }else return null
 }
 return s.trim()
}
function parse(e,context){
 if(e.textContent.length>3600)return
 let parts
 const list=e.matches('ul,ol')
 if(list){
  if(e.children.length<2||e.children.length>16||e.hasAttribute('start'))return
  parts=Array.from(e.children,extract)
  if(parts.some(x=>!x||arrow.test(x))||!parts.every(x=>date.test(x)))return
 }else{
  let s=extract(e)
  if(!s)return
  if(e.matches('pre')&&(!context||e.querySelector('code[class]:not(.language-text):not(.language-plaintext)')))return
  if(/\\(?:text|begin|rightarrow|downarrow|Rightarrow|to)\b/.test(s))s=texWords(s)
  if(!s||s.length>3500||/https?:\/\/|[{}\\^=_<>]/.test(s.replace(/-{1,2}>|=>/g,'')))return
  const lines=s.split(/\n+/).map(x=>x.trim()).filter(Boolean)
  if(lines.length>1&&lines.every(x=>date.test(x)&&!arrow.test(x)))parts=lines
  else{
   if(!arrow.test(s))return
   if(lines.length>1&&lines.some((l,i)=>i&&!/^(?:[↓→⇓⇒➜⬇]|->)/.test(l)&&!/(?:[↓→⇓⇒➜⬇]|->)$/.test(lines[i-1])))return
   parts=s.split(arrow)
  }
 }
 parts=parts.map(t=>t.replace(/\s+/g,' ').trim())
 if(parts.length<2||parts.length>16||parts.some(t=>!t||t.length>240))return
 const dated=parts.filter(t=>date.test(t)).length
 if(!parts.every(t=>/\p{L}{3}/u.test(t)||/^(?:1\d{3}|20\d{2})$/.test(t)))return
 if(parts.length===2&&!context&&!dated&&parts.join('').length>145)return
 return {parts,timeline:dated>=2||context&&parts.every(t=>/^(?:1\d{3}|20\d{2})\b/.test(t))}
}
function render(block,{parts,timeline},lang){
 const labels=({en:['Timeline','Visual sequence',' events',' steps','Practice sequence','Show all steps','Reveal step '],es:['Línea de tiempo','Esquema visual',' hitos',' etapas','Practicar secuencia','Mostrar todas las etapas','Revelar etapa '],de:['Zeitleiste','Ablauf',' Ereignisse',' Schritte','Ablauf üben','Alle Schritte zeigen','Schritt anzeigen ']})[lang]||['Linha do tempo','Esquema visual',' marcos',' etapas','Praticar sequência','Mostrar todas as etapas','Revelar etapa ']
 const figure=document.createElement('figure')
 figure.className='r-frame'+(timeline?' r-timeline':'')
 const caption=make(figure,'figcaption','r-caption')
 const title=make(caption,'span','r-diagram-name',timeline?labels[0]:labels[1])
 const glyph=document.createElementNS('http://www.w3.org/2000/svg','svg')
 glyph.setAttribute('viewBox','0 0 24 24');glyph.setAttribute('aria-hidden','true')
 const path=document.createElementNS(glyph.namespaceURI,'path')
 path.setAttribute('d',timeline?'M5 2v20 M5 5h6m-6 7h6M5 19h6 M14 5h7m-7 7h4m-4 7h7':'M8 2h8v6H8z M12 8v4 M5 16v-4h14v4 M2 16h6v6H2z M16 16h6v6h-6z')
 glyph.append(path);title.prepend(glyph)
 make(caption,'span','r-total',parts.length+(timeline?labels[2]:labels[3]))
 const flow=make(figure,'div','r-flow')
 flow.setAttribute('role','list')
 const rows=parts.map((part,i)=>{
  const row=make(flow,'div','r-row')
  row.setAttribute('role','listitem')
  const when=timeline&&date.exec(part)
  make(row,'span','r-index',String(i+1).padStart(2,'0'))
  const step=make(row,'div','r-step')
  if(when){
   make(step,'span','r-year',when[1])
   make(step,'span','r-body',when[2])
  }else{
   const both=part.split(/\s+\+\s+/)
   const split=/^([^:]{3,48}?)(?:\s+[-–—]\s+|:\s+)(.{4,})$/.exec(part)
   if(both.length===2&&both.every(x=>/\p{L}{3}/u.test(x)&&x.length<=68)){
    const pair=make(step,'div','r-pair')
    make(pair,'span','r-branch',both[0]);make(pair,'span','r-plus','+');make(pair,'span','r-branch',both[1])
   }else if(split){
    make(step,'span','r-label',split[1]);make(step,'span','r-body',split[2])
   }else make(step,'span','r-phrase',part)
  }
  return {row,step,nodes:[...step.childNodes]}
 })
 block.replaceWith(figure)
 if(parts.length<3)return
 const tools=make(figure,'div','r-tools')
 const toggle=make(tools,'button','r-toggle',labels[4])
 toggle.type='button'
 function reset(){
  toggle.textContent=labels[4]
  toggle.setAttribute('aria-pressed','false')
  for(const {step,nodes} of rows)step.replaceChildren(...nodes)
 }
 toggle.setAttribute('aria-pressed','false')
 toggle.onclick=()=>{
  if(toggle.getAttribute('aria-pressed')==='true')return reset()
  toggle.textContent=labels[5]
  toggle.setAttribute('aria-pressed','true')
  for(const [i,{step,nodes}] of rows.entries()){
   step.replaceChildren()
   const b=make(step,'button','r-recall',labels[6]+(i+1))
   b.type='button'
   b.onclick=()=>{
    step.replaceChildren(...nodes);step.tabIndex=-1;step.focus({preventScroll:true})
    if(!flow.querySelector('.r-recall'))reset()
   }
  }
  flow.scrollIntoView({block:'nearest'})
 }
}
export function diagrams(prose,lang='pt-BR'){
 let context=false,found=false
 const blocks=[...prose.children]
 for(let i=0;i<blocks.length;i++){
  const el=blocks[i]
  if(!el.isConnected)continue
  if(el.matches('h1,h2,h3,h4,h5,h6,hr')){context=flowTitle.test(el.textContent);continue}
  if(el.matches('blockquote')&&diagrams(el,lang)){found=true;continue}
  if(!el.matches('p,pre,ol,ul'))continue
  if(el.matches('p')&&el.textContent.length<90&&el.firstElementChild?.matches('strong')&&el.children.length===1&&flowTitle.test(el.textContent)&&!arrow.test(el.textContent)){context=true;continue}
  // Some answers separate vertical arrows with blank lines.
  if(el.matches('p')&&blocks[i+1]?.matches('p')){
   const combined=document.createElement('p')
   const run=[el]
   while(run.length<31){
    const a=blocks[i+run.length],b=blocks[i+run.length+1]
    if(!a?.matches('p')||!b?.matches('p')||!/^([↓→⇓⇒➜⬇]|->)$/.test(extract(a)||''))break
    run.push(a,b)
   }
   if(run.length>1){
    const texts=run.map(extract)
    if(texts.every(Boolean)){
     combined.textContent=texts.join(' ')
     const multi=parse(combined,context)
     if(multi){render(el,multi,lang);run.slice(1).forEach(x=>x.remove());i+=run.length-1;found=true;continue}
    }
   }
  }
  const result=parse(el,context)
  if(result){render(el,result,lang);found=true}
 }
 return found
}

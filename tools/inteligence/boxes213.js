import {parseVisual,drawVisual} from './visual214.js'
// Parse single-column text frames before Markdown can split them into tables,
// headings or rules. Leave source code, multi-column tables and math intact.
const top=/^(?:[┌╭╔┏┍┎][─━═╌┄┈-]{2,}[┐╮╗┓┑┒]?|\+[-=]{3,}\+)$/
const bottom=/^(?:[└╰╚┗┕┖][─━═╌┄┈-]{2,}[┘╯╝┛┙┚]?|\+[-=]{3,}\+)$/
const edge=/^[│┃║┆┇┊┋|]/
const spacer=/^[├╠┣][─━═╌┄┈-]{2,}[┤╣┫]$/
const link=/^(?:[│┃║| ]*(?:↓|⬇|⇩|⇓|⤵|▼|➜|→|->|⬇️|👇|[vV])[︎️]?)+$/u
const strip=s=>s.trim().replace(/^>\s?/,'').trim()
const bullet=/^(?:[-*+•·▪◦‣–—]|✓|✔️?)\s+/
const visible=s=>s.replace(/[*_]/g,'').trim()
function readBox(lines,start){
 const first=strip(lines[start])
 if(!top.test(first))return null
 const rows=[]
 for(let j=start+1;j<lines.length&&j-start<140;j++){
  let line=strip(lines[j])
  if(!line||spacer.test(line))continue
  if(bottom.test(line)){
   if(!rows.length)return null
   const title=rows.shift().replace(/^#{1,6}\s+/,'').replace(bullet,'')
   if(!visible(title)||title.length>260)return null
   const body=[]
   for(const row of rows){
    if(bullet.test(row))body.push('- '+row.replace(bullet,''))
    else if(body.length&&body.at(-1).startsWith('- '))body[body.length-1]+=' '+row
    else body.push(row)
   }
   return {title,body,end:j+1}
  }
  if(!edge.test(line)||line.length>1400)return null
  line=line.slice(1).replace(/[│┃║┆┇┊┋|]\s*$/,'').trim()
  if(/[│┃║┆┇┊┋]|(?:^|\s)\|(?:\s|$)/.test(line))return null
  if(line)rows.push(line)
 }
 return null
}
function readGroup(lines,i){
 let box=readBox(lines,i)
 if(!box)return null
 const boxes=[box],connections=[]
 while(boxes.length<40){
  let k=box.end,arrow=false
  while(k<lines.length){
   const t=strip(lines[k])
   if(t&& !link.test(t)&&!/^([│┃║|])+$/.test(t))break
   if(t&&link.test(t))arrow=true
   k++
  }
  const next=k<lines.length&&readBox(lines,k)
  if(!next)break
  connections.push(arrow)
  boxes.push(next);box=next
 }
 return {boxes,connections,end:box.end}
}
function convert(lines){
 const out=[]
 let changed=false
 for(let i=0;i<lines.length;){
  const f=/^\s*(\x60{3,}|~{3,})\s*(.*?)\s*$/.exec(lines[i])
  if(f){
   let j=i+1
   while(j<lines.length&&!lines[j].trim().startsWith(f[1]))j++
   const inside=lines.slice(i+1,j)
   const start=inside.findIndex(s=>s.trim())
   const group=j<lines.length&&start>=0&&/^(?:text|plaintext|txt|ascii|diagram|fluxograma)?$/i.test(f[2])&&readGroup(inside,start)
   if(group&&inside.slice(group.end).every(s=>!s.trim())){out.push(group);changed=true}
   else{
    const visual=j<lines.length&&parseVisual(inside,f[2],lines.slice(Math.max(0,i-7),i),lines.slice(j+1,j+14))
    if(visual){out.push(visual);changed=true}
    else out.push(lines.slice(i,j+1).join('\n'))
   }
   i=j+1
   continue
  }
  const group=readGroup(lines,i)
  if(group){out.push(group);changed=true;i=group.end}
  else out.push(lines[i++])
 }
 return changed?out:null
}
const newEl=(parent,tag,name,text)=>{
 const el=document.createElement(tag)
 el.className=name
 if(text)el.textContent=text
 parent.append(el);return el
}
function heading(s){
 const t=visible(s)
 const m=/^(\d{1,2}\s*[ºª°]\s*[\p{L}]+)\s*(?:[—–:-]|\|)\s*(.+)$/u.exec(t)
 return m&&{badge:m[1],name:m[2]}
}
function draw(group,formatted,anchor){
 if(group.layout)return drawVisual(group,anchor)
 const {boxes,connections}=group
 const figure=document.createElement('figure')
 figure.className='ii-board'
 const prev=anchor.previousElementSibling
 const caption=prev?.matches('p')&&prev.childNodes.length===1&&prev.firstChild.nodeName==='STRONG'&&prev.textContent.length<=110&&!prev.querySelector('a,.formula')?prev:null
 if(caption){
  newEl(figure,'figcaption','ii-btitle',caption.textContent)
  caption.remove()
 }
 const panels=newEl(figure,'div','ii-panels')
 const headings=boxes.map(b=>heading(b.title))
 const parallel=headings.every(h=>h&&/ (?:estado|grupo|classe|setor|categoria)$/i.test(h.badge))
 if(parallel)panels.classList.add('ii-parallel')
 for(const [i,b] of boxes.entries()){
  if(i&&connections[i-1]&&!parallel)newEl(panels,'div','ii-join','↓').setAttribute('aria-hidden','true')
  const card=newEl(panels,'section','ii-panel')
  card.dataset.shade=i%4
  const head=newEl(card,'div','ii-bhead')
  const h=headings[i]
  if(h)newEl(head,'span','ii-tag',h.badge)
  const name=newEl(head,'div','ii-bname')
  if(h)name.textContent=h.name
  else{
   const part=formatted(b.title,name)
   part.replaceWith(...part.childNodes)
  }
  if(b.body.length){
   const content=newEl(card,'div','ii-bcontent')
   const part=formatted(b.body.join('\n'),content)
   part.replaceWith(...part.childNodes)
  }
 }
 anchor.replaceWith(figure)
}
// Only the local display copy changes. The server turn stays available unchanged.
export function frameAnswer(text,root,formatted){
 if(!/[┌╭╔┏┍┎]|\+[-=]{3,}\+|\x60{3}|~{3}/.test(text))return null
 const parts=convert(text.replace(/\r\n?/g,'\n').split('\n'))
 if(!parts)return null
 let token='IIQUADRO'
 while(text.includes(token))token+='Q'
 const groups=[]
 const md=parts.map(p=>typeof p==='string'?p:'\n\n'+token+groups.push(p)+'\n\n').join('\n')
 const prose=formatted(md,root)
 const slots=[...prose.children].filter(e=>e.nodeName==='P'&&e.textContent.startsWith(token))
 if(slots.length!==groups.length||slots.some((s,i)=>s.textContent!==token+(i+1))){
  prose.remove()
  return null
 }
 slots.forEach((slot,i)=>draw(groups[i],formatted,slot))
 const clean=parts.map(p=>typeof p==='string'?p:p.layout?'\n'+p.clean+'\n':'\n'+p.boxes.map((b,i)=>{
  const title=/^\*\*[^*]+\*\*$/.test(b.title)?b.title:'**'+b.title+'**'
  return (i&&p.connections[i-1]?'↓\n\n':'')+title+(b.body.length?'\n\n'+b.body.join('\n'):'')
 }).join('\n\n')+'\n').join('\n')
 return {prose,clean}
}
const frameStyle=document.createElement("style")
frameStyle.textContent=`
.prose .ii-board{margin:1.1em 0 1.4em;min-width:0;border:1px solid #bcdcd1;border-radius:18px;background:#f5faf8;overflow:hidden;box-shadow:0 4px 14px #153f300b;container-type:inline-size;text-align:left;line-height:1.45;overflow-wrap:anywhere}
.ii-board .ii-btitle{padding:14px 16px;background:linear-gradient(110deg,#005b46,#097654);color:white;font-size:.96em;line-height:1.35;font-weight:680;letter-spacing:-.015em;text-wrap:balance}
.ii-board .ii-panels{display:grid;align-items:stretch;gap:12px;grid-template-columns:minmax(0,1fr);padding:13px}
.ii-board .ii-panel{--c:#00664b;--wash:#e5f6ed;display:block;min-width:0;background:white;border:1px solid #d7e7df;border-radius:13px;box-shadow:0 2px 5px #164f4209;overflow:hidden;padding:0;margin:0}
.ii-board [data-shade="1"]{--c:#205994;--wash:#e8f2ff}
.ii-board [data-shade="2"]{--c:#69409a;--wash:#f1ebfc}
.ii-board [data-shade="3"]{--c:#924a15;--wash:#fff0dd}
.ii-board .ii-bhead{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:var(--wash);color:var(--c);font-size:1em;font-weight:730;line-height:1.35;padding:11px 14px}
.ii-board .ii-tag{font-size:.78em;font-weight:650;letter-spacing:.005em;padding:4px 8px;border-radius:7px;color:white;background:var(--c)}
.ii-board .ii-bname{flex:1 1 85px;min-width:0}
.ii-board .ii-bname :is(p,strong){color:inherit;margin:0;font-weight:inherit;line-height:inherit}
.ii-board .ii-bcontent{font-size:.93em;line-height:1.5;color:#1e322c;padding:11px 14px 13px}
.prose .ii-bcontent :is(p,ul,ol){margin:0 0 .5em;text-align:left}
.prose .ii-bcontent :is(ul,ol){padding-left:1.22em}
.prose .ii-bcontent li+li{margin-top:.28em}
.prose .ii-bcontent li::marker{color:var(--c)}
.prose .ii-bcontent :last-child{margin-bottom:0}
.ii-board .ii-join{color:#19755e;font-size:21px;line-height:1;text-align:center;margin:-8px 0;font-weight:600}
@container(max-width:355px){.ii-board .ii-panels{padding:9px;gap:10px}.ii-board .ii-bhead,.ii-board .ii-bcontent{padding:10px 12px}.ii-board .ii-btitle{padding:13px}}
@container(min-width:680px){.ii-board .ii-parallel{grid-template-columns:repeat(auto-fit,minmax(202px,1fr));gap:13px;padding:15px}.ii-board .ii-parallel .ii-bhead{align-items:flex-start;flex-direction:column}.ii-board .ii-parallel .ii-bname{flex:none;max-width:100%}}

`
document.head.append(frameStyle)

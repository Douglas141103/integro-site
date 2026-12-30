// Interpret only diagram-shaped, plain-text blocks. Keep source positions
// until wrapped labels have been assigned to their original column.
const connector=/[┌-╿│┃↓⬇▼⇩⇓⤵→➜⟶|]/
const down=/[↓⬇▼⇩⇓⤵]/
const branch=/[├└╰┣┗╚╠][─━═-]/
const word=/[\p{L}\p{N}]/u
function label(s){
 return s.replace(/^[ \t*•🔸]+/u,'').replace(/^[\s[\]【】]+|[\s[\]【】]+$/g,'').replace(/\*\*/g,'').replace(/^[·•-]\s+/,'').trim()
}
function cells(line){
 const raw=line.replace(/[\u2500-\u257f|↓⬇▼⇩⇓⤵→⟶➜️]/g,' ').replace(/--+>|-{3,}/g,m=>' '.repeat(m.length))
 const parts=[]
 for(const m of raw.matchAll(/\S(?:.*?\S)?(?=\s{2,}|$)/gu)){
  const text=label(m[0])
  if(word.test(text))parts.push({text,x:m.index+(m[0].length-1)/2})
 }
 return parts
}
function levels(lines,after){
 const groups=[]
 let rows=[]
 function flush(){if(rows.length)groups.push(rows);rows=[]}
 for(const line of lines){
  if(!line.trim()){flush();continue}
  const names=cells(line).map(c=>c.text)
  if(!names.length)continue
  if(/^\s*🔸/u.test(line))flush()
  rows.push(names.join('  ·  '))
 }
 flush()
 let list=groups.length===1?groups[0].map(t=>[t]):groups
 if(list.length<2||list.length>10)return null
 // Merge peers only when the accompanying explanation explicitly groups them.
 const following=after.join('\n').replace(/\*/g,'').toLowerCase()
 const clean=s=>s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu,'').trim()
 for(let i=1;i<list.length;i++){
  const left=list[i-1],right=list[i]
  if(left.length!==1||right.length!==1)continue
  const a=clean(left[0]),b=clean(right[0])
  if(a&&b&&following.split('\n').some(l=>l.includes(a+' e '+b)||l.includes(a+' e a '+b)||l.includes(a+' e os '+b)||l.includes(a+' e as '+b))){
   list.splice(i-1,2,[left[0]+'  ·  '+right[0]])
   i--
  }
 }
 return list.map(([name,...details])=>({name,details}))
}
function blocks(lines){
 const nodes=[]
 let node,columns=null,lanes=null,newStep=true,split=false
 for(const line of lines){
  const row=cells(line)
  if(!row.length){
   if(down.test(line)){
    if((line.match(/[↓⬇▼⇩⇓⤵]/g)||[]).length===1){newStep=true;columns=lanes=null}
    else{split=true;lanes=null}
   }
   if(/[┬┼]/.test(line))split=true
   continue
  }
  if(!node||newStep){
   node={name:row.map(c=>c.text).join('  ·  '),details:[],children:[]}
   nodes.push(node);newStep=false;split=false;columns=lanes=null
   continue
  }
  if(row.length>=2&&(!columns||row.length>columns.length)){
   columns=row.map(c=>c.x)
   lanes=columns.map(()=>[])
   node.children.push(...lanes)
  }
  if(columns){
   if(!lanes)lanes=node.children.slice(-columns.length)
   const used=new Set()
   for(const [n,cell] of row.entries()){
    let col=n
    if(row.length!==columns.length){
     let min=Infinity
     columns.forEach((center,j)=>{
      const d=Math.abs(center-cell.x)
      if(!used.has(j)&&d<min){min=d;col=j}
     })
    }
    used.add(col)
    const list=lanes[col]
    if(split||!list.length)list.push(cell.text)
    else list[list.length-1]+=' '+cell.text
   }
   split=false
  }else if(branch.test(line)||/^\s*[-•]/.test(line)){
   node.children.push([row[0].text])
  }else node.details.push(row[0].text)
 }
 return nodes
}
export function parseVisual(inside,language,before,after){
 if(!/^(?:text|plaintext|txt|ascii|diagram|fluxograma|pyramid|tree|mapa|esquema)?$/i.test(language.trim()))return null
 if(inside.length<2||inside.length>180||inside.some(s=>s.length>450))return null
 const lines=inside.map(l=>l.replace(/\t/g,'    ').trimEnd())
 const s=lines.join('\n')
 const title=before.slice().reverse().find(l=>/^\s*(?:#{1,6} |\*\*)/.test(l))||''
 const pyramid=/pir[âa]mide/i.test(title)
 const context=pyramid||/esquema|diagrama|mapa (?:mental|conceitual)|organograma|fluxograma|hierarquia|ciclo|linha do tempo/i.test(title)
 if(!pyramid&&(!connector.test(s)||(!context&&!/[┌├└┬┴│╔╚╠▼↓⬇]/.test(s))))return null
 if(/(?:https?:\/\/|<[\w/!]|\\(?:frac|ce|sqrt|begin)\b|[{}]|(?:^|\n)\s*\|\s*:?-{3,}:?\s*\||(?:^|\n)\s*(?:function |const |let |import |def |class ))/.test(s))return null
 if(!pyramid&&lines.filter(l=>word.test(l)).length<2)return null
 const nodes=pyramid?levels(lines,after):blocks(lines)
 if(!nodes?.length||nodes.length>24||nodes.some(n=>n.name.length>240||n.children?.length>30))return null
 if(nodes.length===1&&!nodes[0].details.length&&!nodes[0].children?.length)return null
 const layout=pyramid?'pyramid':nodes.length>1?'path':'tree'
 const clean=nodes.map((node,i)=>[
  (layout==='pyramid'?(i+1)+'. ':'')+'**'+node.name+'**',
  ...node.details.map(s=>'- '+s),
  ...(node.children||[]).map(list=>'- '+list.join(' → '))
 ].join('\n')).join(layout==='path'?'\n\n↓\n\n':'\n\n')
 return {nodes,layout,clean}
}
function add(p,t,c,s){
 const e=document.createElement(t)
 e.className=c
 if(s)e.textContent=s
 p.append(e);return e
}
export function drawVisual(group,anchor){
 const f=document.createElement('figure')
 f.className='ii-visual v-'+group.layout
 const pyramid=group.layout==='pyramid'
 const total=group.nodes.length
 f.setAttribute('aria-label',pyramid?'Pirâmide de cima para baixo':group.layout==='tree'?'Mapa de relações':'Fluxograma')
 const content=add(f,'div','v-content')
 content.setAttribute('role','list')
 for(const [i,n] of group.nodes.entries()){
  if(i&&!pyramid)add(content,'div','v-link','↓').setAttribute('aria-hidden','true')
  const section=add(content,'div','v-section')
  section.setAttribute('role','listitem')
  section.dataset.tone=String(i%5)
  if(pyramid){
   const stripe=add(section,'div','v-stripe')
   stripe.setAttribute('aria-hidden','true')
   const a=(total-i)*49/total,b=(total-i-1)*49/total
   stripe.style.clipPath='polygon('+a+'% 0,'+(100-a)+'% 0,'+(100-b)+'% 100%,'+b+'% 100%)'
  }
  const main=add(section,'div','v-main')
  const label=add(main,'div','v-label')
  add(label,'div','v-name',n.name)
  for(const s of n.details)add(label,'div','v-note',s)
  if(n.children?.length){
   const branches=add(main,'div','v-branches')
   for(const [k,arr] of n.children.entries()){
    const column=add(branches,'div','v-arm')
    column.dataset.tone=String((k+1)%5)
    for(const [j,text] of arr.entries()){
     if(j)add(column,'div','v-next','↓').setAttribute('aria-hidden','true')
     add(column,'div',j?'v-leaf':'v-topic',text)
    }
   }
  }
 }
 anchor.replaceWith(f)
}
const visualStyle=document.createElement("style")
visualStyle.textContent=`
.prose .ii-visual{margin:1.1em 0 1.45em;min-width:0;border:1px solid #c6e0d5;border-radius:19px;container-type:inline-size;line-height:1.43;text-align:left;background:radial-gradient(#176c4d13 .9px,transparent 1px) 0 0/14px 14px,#f5faf7;color:#193d33;box-shadow:0 4px 12px #26463209;overflow-wrap:anywhere}
.ii-visual .v-content{padding:15px}
.ii-visual [data-tone="0"]{--tone:#056b52;--pale:#e0f4eb}
.ii-visual [data-tone="1"]{--tone:#235b9b;--pale:#e5f0ff}
.ii-visual [data-tone="2"]{--tone:#70469c;--pale:#f1e9fc}
.ii-visual [data-tone="3"]{--tone:#905013;--pale:#feefd9}
.ii-visual [data-tone="4"]{--tone:#a63c57;--pale:#fbe9ee}
.ii-visual .v-name,.ii-visual .v-topic{font-size:.92em;font-weight:720;line-height:1.38}
.ii-visual .v-note,.ii-visual .v-leaf{font-size:.89em;line-height:1.4}
.ii-visual .v-note{margin-top:.32em}
.ii-visual .v-label{border-radius:12px;padding:12px 13px;min-width:0;box-shadow:0 2px 4px #143a290e}
.v-pyramid .v-section{display:grid;grid-template-columns:29% minmax(0,1fr);align-items:stretch;gap:12px}
.v-pyramid .v-section+.v-section{margin-top:5px}
.v-pyramid .v-stripe{background:linear-gradient(105deg,#ffffff26 0 50%,transparent 50%),var(--tone);min-height:56px}
.v-pyramid .v-label{display:flex;flex-direction:column;justify-content:center;background:var(--pale);color:var(--tone);border-left:3px solid var(--tone);border-radius:4px 12px 12px 4px}
.v-pyramid .v-note{font-size:.78em;font-weight:550}
.ii-visual:not(.v-pyramid) .v-label{background:var(--tone);color:#fff;text-align:center}
.ii-visual .v-main{min-width:0}
.ii-visual .v-link{font-size:22px;color:#377c6b;font-weight:600;text-align:center;line-height:1.15;padding:2px 0}
.ii-visual .v-branches{position:relative;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,158px),1fr));gap:9px;padding:18px 0 0}
.ii-visual .v-branches:before{content:"";width:2px;height:18px;position:absolute;left:calc(50% - 1px);top:0;background:#98bfb2}
.ii-visual .v-arm{min-width:0;position:relative;background:white;border-radius:11px;border:1px solid #d7e7df;overflow:hidden;text-align:center}
.ii-visual .v-topic{color:var(--tone);background:var(--pale);padding:10px 9px}
.ii-visual .v-next{font-size:17px;line-height:1.2;color:var(--tone);padding:4px 0}
.ii-visual .v-leaf{padding:0 10px 10px}
.ii-visual .v-leaf:not(:last-child){padding-bottom:0}
@container(max-width:450px){
 .ii-visual .v-content{padding:11px}
 .v-pyramid .v-section{gap:8px;grid-template-columns:25% minmax(0,1fr)}
 .ii-visual .v-label{padding:11px}
 .ii-visual .v-branches{grid-template-columns:minmax(0,1fr);padding:12px 0 0 17px;gap:7px;margin-left:9px}
 .ii-visual .v-branches:before{left:0;top:0;height:calc(100% - 18px);width:2px}
 .ii-visual .v-arm{overflow:visible;text-align:left}
 .ii-visual .v-arm:before{content:"";position:absolute;width:17px;top:17px;left:-18px;background:#98bfb2;height:2px}
 .ii-visual .v-arm:last-child:after{content:"";position:absolute;left:-18px;top:19px;bottom:-1px;width:2px;background:#f5faf7}
 .ii-visual .v-topic{border-radius:10px;padding:9px 12px}
 .ii-visual .v-next{float:left;padding:7px 0 0 10px}
 .ii-visual .v-leaf,.ii-visual .v-leaf:not(:last-child){padding:7px 9px 6px 30px}
}
`
document.head.append(visualStyle)

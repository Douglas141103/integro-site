import {divisionSigns} from './division.js'
export const tokens=/⟬II(\d+)⟭/g
const mathCode=/\\(?:d?frac|sqrt|int|lim|ce|pu|mathrm|begin|sum|Delta|alpha|beta|gamma|vec|sin|cos|tan|log|left|theta|pi)\b|[A-Za-z0-9)](?:[_^](?:\{|\w))/
const html=(s)=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&')
export function separate(input,items=[]){
 const slot=(f,display=false)=>{
  if(f.length>3000)return f
  let raw=html(f.trim()).replace(/^\\(?:\[|\()|\\(?:\]|\))$/g,'').replace(/^\${1,2}|\${1,2}$/g,'').trim()
  if(!raw)return ''
  if(/^(?:[A-Z][a-z]?\d*|[0-9]|[ ()+\-=><→⇌])+$/u.test(raw)&&/->|→|⇌/.test(raw)&&/[A-Z]/.test(raw))raw='\\ce{'+raw.replace(/→/g,'->').replace(/⇌/g,'<=>')+'}'
  if(/\\\\(?:frac|dfrac|ce|sqrt|mathrm|times|cdot|Delta|pi|sum|int)\b/.test(raw)&&!raw.includes('begin{'))raw=raw.replace(/\\\\(?=[a-zA-Z])/g,'\\')
  raw=divisionSigns(raw)
  items.push({raw,display})
  return '⟬II'+items.length+'⟭'
 }
 let s=String(input||'').replace(/⟬II(\d+)⟭/g,'［$1］')
 // Read the complete language tag. In particular, text is not TeX.
 const code=[]
 s=s.replace(/^[ \t]*(\x60{3,}|~{3,})([^\r\n]*)\r?\n([\s\S]*?)^[ \t]*\1[ \t]*\r?$/gm,(all,fence,tag,body)=>{
  if(/^(?:tex|latex|math|katex)$/i.test(tag.trim()))return '\n\n'+slot(body,true)+'\n\n'
  return '⟪CODE'+code.push(all)+'⟫'
 })
 s=s.replace(/\\{2}([([])/g,'\\$1').replace(/\\{2}([\])])/g,'\\$1')
 s=s.replace(/\x60{3}[\s\S]*?\x60{3}|\x60[^\n\x60]*\x60|\\\[([\s\S]*?)\\\]|\\\(([\s\S]*?)\\\)|\$\$([\s\S]*?)\$\$|(?<![A-Za-z0-9\\])\$[ \t]*([^$\n]*?[^\s$])[ \t]*\$(?!\d)/g,(all,a,b,c,d)=>{
  if(all.startsWith('\x60')){
   const v=all.replace(/^\x60{1,3}|\x60{1,3}$/g,'').trim()
   if(!all.startsWith('\x60\x60')&&(mathCode.test(v)||/^(?:\\\(|\\\[|\$)/.test(v)))return slot(v)
   return '⟪CODE'+code.push(all)+'⟫'
  }
  return slot(a??b??c??d,a!=null||c!=null)
 })
 s=s.replace(/\\begin\{(align\*?|aligned|gather\*?|gathered|cases|equation\*?|[pbvBV]?matrix|split)\}[\s\S]+?\\end\{\1\}/g,f=>slot(f,true))
 s=s.split('\n').map(row=>{
  if(row.includes('⟪CODE')||!row.trim())return row
  row=row.replace(/\\+(?:div|divisionsymbol)\b(?=\s*[-+(\d])/g,'÷')
  if(!/(?:razão|escala|proporção|ratio|hor[aá]|data|https?:|\\ce\b)/i.test(row)&&!row.trim().startsWith('|'))row=row.replace(/(?<=\d)[ \t]+[/:∶][ \t]+(?=[+-]?\d)/g,' ÷ ')
  let v=row.trim()
  const bare=v.replace(/^(?:[-*] |\d+[.)] )/,'')
  if(!v.includes('⟬II')&&bare===v&&v.length<480&&!v.startsWith('|')&&!/[?!]/.test(v)&&
    (mathCode.test(v)||/^(?:[A-Z0-9][A-Za-z0-9() +-]*)(?:->|→|⇌)[A-Za-z0-9() +\-]+$/.test(v))&&
    !/[a-zÀ-ú]{4,}/i.test(v.replace(/\\[a-z]+|\\text\{[^}]*\}/ig,'')))return slot(v,true)
  return row.replace(/\\(?:[dt]?frac\s*\{(?:[^{}]|\{[^{}]*\})*\}\s*\{(?:[^{}]|\{[^{}]*\})*\}|(?:ce|pu|sqrt|vec|mathrm|boxed)(?:\[[^\]]*\])?\{(?:[^{}]|\{[^{}]*\})*\})|(?<![\w\\])(?:[A-Za-z]|\d+)[_^](?:\{[-\w+]+\}|\d+)(?!\w)/g,f=>slot(f))
 }).join('\n')
 return s.replace(/⟪CODE(\d+)⟫/g,(_,n)=>code[n-1]||'')
}
const glyphs=new Map()
export function clearGlyphs(){glyphs.clear()}
export function svgFor(item){
 const key=Number(!!item.display)+item.raw
 if(glyphs.has(key))return glyphs.get(key)
 const svg=window.FormulaSVG.convert(item.raw,item.display||/\\(?:d?frac|binom)\b/.test(item.raw))
 const w=Number(svg.match(/width="([\d.]+)ex"/)?.[1]),h=Number(svg.match(/height="([\d.]+)ex"/)?.[1])
 if(!w||!h||h>110||w>420)throw Error('size')
 const source=svg.replace(/currentColor/g,'#101e22').replace(/width="[\d.]+ex"/,'width="'+Math.ceil(w*20)+'"').replace(/height="[\d.]+ex"/,'height="'+Math.ceil(h*20)+'"')
 const result={w,h,url:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(source)}
 if(result.url.length<=45000){
  if(glyphs.size>=64)glyphs.delete(glyphs.keys().next().value)
  glyphs.set(key,result)
 }
 return result
}
export function visual(item,lazy=false){
 const span=document.createElement('span')
 span.className=item.display?'formula blockMath':'formula inlineMath'
 try{
  const {w,h,url}=svgFor(item)
  const image=new Image()
  if(lazy){image.loading='lazy';image.decoding='async'}
  image.alt=item.raw;image.src=url
  image.style.width=(w*(item.display?.60:.54))+'em'
  image.style.height=(h*(item.display?.60:.54))+'em'
  span.append(image)
 }catch{
  try{window.temml.render(item.raw,span,{displayMode:item.display,throwOnError:true,trust:false,maxExpand:200,maxSize:[30,30]})}
  catch{span.classList.add('invalidMath');span.textContent=item.raw}
 }
 span.title=item.raw
 return span
}
export async function raster(items){
 const unique=new Map()
 for(const item of items){
  const k=Number(!!item.display)+item.raw
  if(!unique.has(k))unique.set(k,[])
  unique.get(k).push(item)
 }
 const pending=[...unique.values()]
 async function lane(){
  while(pending.length){
   const [item,...others]=pending.shift()
   try{
   const {url,w,h}=svgFor(item),im=new Image()
   im.src=url;await im.decode()
   const scale=Math.min(36,3000/w,1700/h)
   const c=document.createElement('canvas')
   c.width=Math.ceil(w*scale);c.height=Math.ceil(h*scale)
   c.getContext('2d').drawImage(im,0,0,c.width,c.height)
   const bs=await new Promise(ok=>c.toBlob(ok,'image/png'))
   item.png=new Uint8Array(await bs.arrayBuffer());item.w=w;item.h=h
   c.width=0
   for(const copy of others)Object.assign(copy,{png:item.png,w,h})
   }catch{}
  }
 }
 await Promise.all(Array.from({length:Math.min(3,pending.length)},lane))
}

// An activity template describes a visual language. Neither source strings,
// raster pages, question rectangles nor figure coordinates enter this profile.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const mid=(xs,f)=>xs.length?[...xs].sort((a,b)=>a-b)[Math.floor((xs.length-1)/2)]:f
const rounded=n=>Math.round(n*10)/10
const clean=s=>String(s||'').replace(/^[A-Z]{6}\+/,'').replace(/[-_ ](?:semi[- ]?)?(?:bold|italic|regular|oblique|medium|black|demi|light)?(?:italic)?(?:-\d+)?$/i,'').replace(/,.*$/,'').trim()
const common=(a,f)=>{const m=new Map();for(const x of a)if(x)m.set(x,(m.get(x)||0)+1);return [...m.keys()].sort((x,y)=>m.get(y)-m.get(x))[0]||f}
const head=/^(?:nome|escola|estudante|data|professor|turma|alun[oa]|nota|school|date|class|name|student)\b/i
const newItem=/^(?:\[\d+\]\s*)?(?:(?:quest[aã]o|exerc[ií]cio|item|question)\s*)?(\d{1,2})\s*([.):–-])(?!\d)\s*/i
const option=/^(?:\(\s*\)\s*)?([a-e])([.)])\s*/i
const bar=/^[_\. —-]{4,}$/
const body=['Inter',11,0,0,'left',0,'171C20']
export function family(s){
 const name=clean(s)
 return /Inter/i.test(name)?'Inter':/^(?:g_d\d+|sans-serif|sans|ArialMT)$/i.test(name)?'Arial':/^TimesNewRoman/i.test(name)?'Times New Roman':name||'Inter'
}
function vote(rows,base){
 const fs=rows.map(a=>a[5]).filter(f=>f&&f[1]>=5&&f[1]<=55)
 if(!fs.length)return [...base]
 const align=common(fs.map(f=>f[4]),base[4])
 return [common(fs.map(f=>family(f[0])),base[0]),rounded(clamp(mid(fs.map(f=>f[1]),base[1]),8.5,26)),
   +!!mid(fs.map(f=>+f[2]),base[2]),+!!mid(fs.map(f=>+f[3]),base[3]),align,
   +!!mid(fs.map(f=>f[5]).filter(v=>v!=null),base[5]),common(fs.map(f=>f[6]),base[6])]
}
function defaults(w,h,columns,base=body){
 const f=[...base]
 return {w,h,columns,margin:34,top:30,gap:25,leading:1.31,separator:columns===2,frame:'none',head:'rule',reading:false,
  number:'1)',option:'A)',lines:3,base:f,heading:[f[0],Math.min(22,f[1]*1.45),1,0,'center',0,f[6]],
  subtitle:[f[0],f[1],1,0,'center',0,f[6]],question:[...f],choice:[...f]}
}
export function fromSource(pages,v){
 const available=pages.filter(p=>!p.auxiliary)
 const first=available[0]||pages[0]
 const factor=clamp(842/Math.max(first.h,first.w),.72,1.5)
 const w=rounded(clamp(first.w*factor,360,1200)),h=rounded(clamp(first.h*factor,420,1200))
 const divider=available.flatMap(p=>p.metrics?.vertical||[]).find(([a,b,c])=>a>425&&a<575&&c-b>350)
 const printed=[],choices=[],base=[],titles=[],subtitles=[],before=[],numbers=[],answers=[],differences=[],begins=[]
 let hasFields=false
 const all=available.flatMap(p=>p.anchors||[]).filter(a=>a[5])
 for(const p of available){
  const anchors=(p.anchors||[]).filter(a=>a[4]&&a[1]<958)
  const rows=anchors.filter(a=>newItem.test(a[4].trim()))
  for(const a of rows)begins.push(a[0])
 }
 const columns=divider||v?.columns===2||v?.grid||v?.measured||begins.some(x=>x>466&&x<650)&&begins.some(x=>x<220)?2:1
 const cut=divider?.[0]||500
 const left=[],right=[]
 let seen=false
 for(const [index,p] of available.entries()){
  const rows=(p.anchors||[]).filter(a=>a[4]&&a[1]<958&&a[3]>=6&&a[3]<=90).sort((a,b)=>columns===2?(a[0]>=cut-12)-(b[0]>=cut-12)||a[1]-b[1]:a[1]-b[1])
  let last
  for(const a of rows){
   const [x,y,width,height,t,f]=a,s=t.trim()
   if(width<6||!s)continue
   if(!index&&y<230&&head.test(s)&&!newItem.test(s)){hasFields=true;continue}
   if(bar.test(s)){answers.push(a);continue}
   const q=s.match(newItem),alt=s.match(option)
   if(x<210&&width>90)left.push(x)
   if(x>=cut-2&&x<cut+140&&width>90)right.push(x)
   const center=x+width/2
   const centered=Math.abs(center-(columns===2&&width<480?(x>cut?750:250):500))<30&&width<(columns===2?345:685)
   const caps=+(/[A-ZÀ-Ú]{3}/.test(s)&&s===s.toUpperCase()&&!q&&!alt)
   const row=f?[x,y,width,height,t,[...f.slice(0,4),centered?'center':'left',caps,f[6]]]:a
   if(q){seen=true;printed.push(row);numbers.push((q[1][0]==='0'?'01':'1')+q[2])}
   else if(alt)choices.push(row)
   else if(!index&&!seen&&y<310&&width>105&&s.length<115&&(f?.[1]>=13&&f?.[2]||width>450&&caps))titles.push(row)
   else if(s.length<95&&(centered||caps||f?.[2])&&width>45&&width<650)subtitles.push(row)
   else if(width>110){base.push(row);if(!seen)before.push(row)}
   if(last&&Math.abs(last[0]-x)<24&&f?.[1]){
    const ratio=(y-last[1])*h/1000/f[1]
    if(ratio>1.08&&ratio<1.78)differences.push(ratio)
   }
   last=a
  }
 }
 const scanSize=mid((first.anchors||[]).filter(a=>a[2]>120&&a[3]>6&&a[3]<27).map(a=>a[3]*h/1250),11)
 const normal=vote(base.length?base:printed,all.length?body:['Inter',rounded(clamp(scanSize,10,13)),0,0,'left',0,'171C20'])
 normal[1]=clamp(normal[1],9,14);normal[4]='left';normal[5]=0
 const s=defaults(w,h,columns,normal)
 const pos=mid(begins.filter(x=>x<200),mid(left,57))
 s.margin=rounded(clamp(pos*w/1000,24,w*.14))
 s.top=rounded(clamp(((first.metrics?.solid||[]).find(n=>n>15&&n<105)||mid(first.metrics?.lines?.slice(0,1).map(a=>a[0])||[],38))*h/1000,21,54))
 s.separator=!!divider
 s.gap=rounded(clamp((mid(right,cut+19)-cut)*2*w/1000,17,42))
 s.leading=Math.round(mid(differences,1.3)*100)/100
 s.head=hasFields||first.metrics?.solid?.filter(y=>y<230).length>=2?'box':'rule'
 s.frame=v?.frame?.[4]?'dash':v?.frame?'solid':'none'
 s.heading=vote(titles,s.heading)
 s.subtitle=vote(subtitles,s.subtitle)
 s.question=vote(printed,normal)
 s.choice=vote(choices,normal)
 s.number=common(numbers,'1)')
 s.option=common(choices.map(a=>a[4].trim().match(option)?.slice(1).join('')),'A)').replace(/[B-E]/,'A').replace(/[b-e]/,'a')
 s.reading=before.length>=4||subtitles.length>=3||!!v?.measured
 s.lines=clamp(Math.round(answers.length/Math.max(1,printed.length-choices.length/4))||3,2,6)
 const total=clamp(v?.total||Math.max(...printed.map(a=>+a[4].trim().match(newItem)[1]).filter(n=>n<=16),0)||5,1,16)
 const layout=v?.measured?'math':choices.length||v?.pages?.some(p=>p.boxes?.some(b=>b.choice))?choices.length>=total*4?'choice':'mixed':'lines'
 return {v:4,kind:'activity',profile:s,total,columns,layout,scanned:!all.length}
}
// Old saved models can be used directly, without fetching old worksheet pages.
export function profileOf(v){
 if(v?.profile)return v.profile
 const pages=v?.pages||[],boxes=pages.flatMap(p=>p.boxes||[])
 const cols=v?.grid||v?.columns===2||v?.measured||boxes.some(b=>b.k==='item'&&b.x>470&&b.w<480)?2:1
 const first=pages[0],w=clamp(first?.w||595,360,1200),h=clamp(first?.h||842,420,1200)
 const group=fn=>boxes.filter(b=>fn(b)&&b.face).map(b=>[0,0,0,0,'',b.face])
 const main=group(b=>b.k==='text'&&!b.face?.[2])
 const qs=group(b=>b.k==='item')
 const base=vote(main.length?main:qs,body)
 const s=defaults(w,h,cols,base)
 s.heading=vote(group(b=>b.k==='title'),s.heading)
 s.subtitle=vote(group(b=>b.k==='text'&&b.face?.[2]),s.subtitle)
 s.question=vote(qs,s.question)
 s.reading=boxes.some(b=>b.k==='text')
 s.head=first?.header||v?.head||v?.structured?'box':'rule'
 s.margin=rounded(clamp(v?.left||mid(boxes.filter(b=>b.k==='item'&&b.x<240).map(b=>b.x),57)*w/1000,23,w*.14))
 s.frame=v?.frame?.[4]?'dash':v?.frame?'solid':'none'
 return s
}
export function styleModel(v){
 if(!v||v.kind==='plan'||v.v===3)return v
 return v.v===4?v:{v:4,kind:'activity',columns:profileOf(v).columns,profile:profileOf(v),total:clamp(v.total||5,1,16)}
}
export const useFlow=(meta,sheet)=>!!(sheet&&meta?.visual&&meta.type!=='key'&&sheet.spec?.paper?.useSource!==false&&
 (meta.visual.v===4||meta.flow===true||meta.visual.v===3&&meta.visual.profile))
export function numberLabel(n,format){
 return (format.startsWith('0')?String(n).padStart(2,'0'):String(n))+format.replace(/^0?1/,'')
}
export function optionLabel(i,format){
 return String.fromCharCode((format.startsWith('a')?97:65)+i)+format.slice(1)
}
export function anchorFor(art,sheet,i=0){
 const items=sheet?.items||[],n=items.length
 if(!n)return 0
 if(Number.isInteger(art?.before)&&art.before>=0&&art.before<=n)return art.before
 const key=v=>String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 const terms=key([art?.title,...(art?.nodes||[]).map(p=>p.label)].join(' ')).split(/[^a-z0-9]+/).filter(w=>w.length>3)
 const ref={aegean:'mapa',map:'mapa',scheme:'esquema',sequence:'sequencia',compare:'comparativ'}[art?.kind]||'figura'
 const scores=items.map(t=>{const words=key(t.prompt);return (words.includes(ref)?6:0)+terms.reduce((v,t)=>v+Number(words.includes(t)),0)})
 const best=Math.max(...scores)
 return best?scores.indexOf(best)+1:Math.min(n,1+Math.floor(i*n/3))
}

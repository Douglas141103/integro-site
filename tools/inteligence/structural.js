import {annotate} from './themeLayout.js'
// All distances are relative to the visible page (0..1000). Never use a model's
// estimate of where a PDF line starts or ends when actual glyph positions exist.
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim()
const median=a=>a.length?a.slice().sort((a,b)=>a-b)[a.length>>1]:0
const clamp=(n,a,b)=>Math.max(a,Math.min(b,Math.round(n)))
const mark=/^(?:(?:quest[aã]o|questao|exerc[ií]cio|question|pregunta|aufgabe)\s*(?:n[.º°o]*\s*)?)?(\d{1,2})\s*(?:[.)º°:]|[-–—])(?!\d)/i
const rule=s=>/^([_—–.\-… ]{4,}|(?:r|resposta|resp|answer)\s*[:.]?\s*[_—–.\-… ]*)$/i.test(s.trim())
const footer=r=>r.y>908&&r.s.length<90&&(/(?:www\.|https?:|©|direitos reservados|^p[aá]gina|^\d+\s*(?:[/]|de)\s*\d+|^\d+$)/i.test(r.s)||r.x>700&&r.h<13&&r.y>930)
const isHeading=r=>r.s.length<78&&/[A-ZÀ-Ú]/.test(r.s)&&r.s===r.s.toUpperCase()&&!mark.test(r.s)
const idField=r=>/^(escola|instituicao|alun[oa]|nome|estudante|professor|turma|serie|data|disciplina|nota|school|student)\b/.test(fold(r.s))
export function auxiliary(page){
 const s=fold(page.anchors.map(a=>a[4]).join(' '))
 if(!s)return false
 const heading=s.slice(0,155)
 if(/^(?:gabarito(?:s)?|chave de respostas|answer key|solucionario|folha de respostas|respostas comentadas)\b/.test(heading))return true
 if(/apoio pedagogico|orientacoes ao professor|material do professor|recursos para o professor/.test(heading)&&/qr\s*code|gabarito|aces[s]?e|clique|redes sociais/.test(s))return true
 const hits=[/qr\s*code|escaneie/,/acesse|clique aqui|siga.nos/,/whatsapp|instagram|redes sociais/,/direitos reservados|direitos autorais/,/gabarito|planejamento/].filter(rx=>rx.test(s)).length
 return hits>=3&&!page.anchors.some(a=>mark.test(String(a[4]||'').trim()))
}
function rowsOf(anchors){
 const list=anchors.filter(a=>a[4]?.trim()&&a[2]>0&&a[3]>=4).map(([x,y,w,h,t])=>({x,y,w,h,t:t.trim(),base:y+Math.round(h*.8)})).sort((a,b)=>a.base-b.base||a.x-b.x)
 const rows=[]
 for(const part of list){
  let r=rows.at(-1)
  if(!r||Math.abs(r.base-part.base)>Math.min(5,Math.max(2,.24*part.h))){
   r={base:part.base,parts:[]};rows.push(r)
  }
  r.parts.push(part)
 }
 for(const r of rows){
  r.parts.sort((a,b)=>a.x-b.x)
  r.x=r.parts[0].x;r.end=Math.max(...r.parts.map(a=>a.x+a.w))
  r.h=Math.max(...r.parts.map(a=>a.h))
  r.y=r.base-Math.round(r.h*.67);r.bottom=r.base+Math.ceil(r.h*.2)
  r.s=r.parts.map(p=>p.t).join(' ').replace(/^\[\d+\]\s*(?=\d+[.)])/,'').replace(/^(\d)\s+(\d)\s*([.)])/, '$1$2$3').trim()
 }
 return rows
}
function divider(p){
 const candidates=(p.metrics?.vertical||[]).filter(([x,t,b])=>x>322&&x<678&&b-t>315)
 const div=candidates.sort((a,b)=>(b[2]-b[1])-(a[2]-a[1]))[0]
 if(div)return div
 // Recover a borderless gutter from repeated left edges, blank space and
 // the distribution of text on both sides. Avoid splitting ordinary paragraphs.
 const a=p.anchors.filter(([x,y,w,h,t])=>y>75&&y<960&&t&&w>18&&h>4)
 const starts=a.filter(([x,y,w,h,t])=>x>415&&x<675&&mark.test(t.trim()))
 if(!starts.length)return null
 const edge=median(starts.map(a=>a[0]))
 const right=a.filter(v=>v[0]>=edge-9),left=a.filter(v=>v[0]+v[2]<edge-12)
 if(right.length<3||left.length<3||!left.some(v=>mark.test(v[4].trim())))return null
 const gap=(edge+Math.max(...left.map(v=>v[0]+v[2])))/2
 if(a.some(v=>v[0]<gap-4&&v[0]+v[2]>gap+4&&v[1]>220))return null
 return [Math.round(gap),Math.max(0,Math.min(...starts.map(a=>a[1]),...left.filter(v=>mark.test(v[4].trim())).map(a=>a[1]))-2),974]
}
function readPage(p){
 const div=divider(p),mid=div?.[0]||1000
 const head=div?p.anchors.filter(a=>a[1]+a[3]*.6<div[1]):[]
 const top=rowsOf(head)
 const body=p.anchors.filter(a=>!div||a[1]+a[3]*.6>=div[1])
 const cols=(div?[[0,mid-4],[mid+4,1000]]:[[0,1000]]).map(([l,r],i)=>{
  const rows=rowsOf(body.filter(a=>(a[0]>=mid?1:0)===i)).filter(row=>!footer(row))
  const x=Math.max(l,Math.min(...rows.map(t=>t.x),r-10))
  const end=Math.min(r,Math.max(...rows.map(t=>t.end),x+(r-l)*.6))
  return {rows,x,end:Math.round(end),l,r,bottom:div?.[2]||970}
 })
 return {top,cols,div}
}
function identify(r,c){
 const match=r.s.match(mark)||r.s.match(/^(?:quest[aã]o|exerc[ií]cio|question|pregunta|aufgabe)\s*(\d{1,2})\b/i)
 if(!match||r.x-c.x>Math.max(34,(c.r-c.l)*.084)||!Number(match[1]))return 0
 return Number(match[1])
}
function headBoxes(top,header){
 const result=[]
 const title=top.find(r=>!idField(r)&&!rule(r.s)&&r.s.length<130&&Math.abs((r.x+r.end)/2-500)<130&&(isHeading(r)||r.h>=18||/atividad|avalia[cç]|prova/i.test(r.s)))
 if(title){
  const x=clamp(Math.min(title.x-4,115),0,970),y=Math.max(0,title.y-3)
  const end=clamp(Math.max(title.end+4,1000-x),x+10,1000)
  const bottom=Math.min(header,top.find(r=>r.y>title.y)?.y||header,title.bottom+4)
  if(bottom-y>=8)result.push({k:'title',label:'Título da atividade',x,y,w:end-x,h:bottom-y})
 }
 for(const r of top){
  const school=r.parts.find(p=>/^(escola|institui[cç][ãa]o|school)\b/i.test(p.t))
  if(!school)continue
  const line=r.parts.find(p=>/_{4,}/.test(p.t))
  if(!line)continue
  const start=line.t.indexOf('_'),count=line.t.match(/_+/)[0].length
  const x=clamp(line.x+line.w*start/line.t.length+(start?8:1),0,970)
  const right=clamp(line.x+line.w*(start+count)/line.t.length-5,x,995)
  const y=Math.max(0,r.y-1),h=Math.min(header,r.base+1)-y
  if(right-x>110&&h>=8)result.push({k:'school',label:'Nome da escola',x,y,w:right-x,h})
  break
 }
 return result
}
function protectedImage(p,row){
 return (p.figures||[]).some(b=>row.x<b.x+b.w-4&&row.end>b.x+4&&row.base>b.y+4&&row.y<b.y+b.h-4)
}
// An item may continue below an illustration, in the next column, or on a
// subsequent sheet. Keep these portions as linked slots, never new questions.
export function structuralLayout(source){
 if(!source?.length||source.some(p=>!p.auxiliary&&!p.nativeText))return null
 let item,number=0,heading=0,first=true,hasColumns=false
 const pages=[]
 for(const p of source){
  const pg={w:p.w,h:p.h,header:0,boxes:[]}
  pages.push(pg)
  if(p.auxiliary){pg.skip=true;continue}
  const {top,cols,div}=readPage(p)
  if(div)hasColumns=true
  if(first&&!div){
   const rs=cols[0].rows
   const id=rs.reduce((n,r,i)=>r.y<240&&idField(r)?i:n,-1)
   let n=0
   while(n<rs.length&&rs[n].y<290&&!identify(rs[n],cols[0])&&(n<=id||isHeading(rs[n])||rs[n].h>19))n++
   if(n)top.push(...rs.splice(0,n))
  }
  if(top.length){
   const stop=div?div[1]-2:top.at(-1).bottom+3
   pg.header=clamp(stop,0,650)
   pg.boxes.push(...headBoxes(top,pg.header))
  }else if(div&&div[1]>84&&div[1]<345&&p.figures?.some(f=>f.y+f.h<=div[1]+4&&f.w>430)){
   pg.header=div[1]-2
  }
  first=false
  for(const c of cols){
   const rows=c.rows
   if(!rows.length)continue
   const normal=median(rows.map(r=>r.h))||14
   const start=c.x,end=Math.min(c.r,Math.max(c.end+2,div?(c.l?1000-cols[0].x:div[0]-(cols[1].x-div[0])):1000-start))
   let group=[],kind='',label='',follow=false
   function flush(){
    if(!group.length)return
    const a=group[0],b=group.at(-1)
    const prev=pg.boxes.at(-1)
    let x=clamp(start-2,c.l,c.r-11),right=clamp(end,x+10,c.r)
    let y=clamp(a.y-2,0,992),bottom=clamp(b.bottom+2,y+8,1000)
    if(prev&&prev.x<right&&prev.x+prev.w>x&&prev.y+prev.h>y){
     const boundary=Math.floor((prev.y+prev.h+y)/2)
     if(boundary-prev.y>=8&&bottom-boundary>=8){prev.h=boundary-prev.y;y=boundary}
    }
    for(const f of p.figures||[]){
     if(f.x>=right||f.x+f.w<=x||f.y>=bottom||f.y+f.h<=y)continue
     if(f.y+f.h<=a.base) y=Math.max(y,f.y+f.h)
     else if(f.y>=b.base-2)bottom=Math.min(bottom,f.y)
     else if(f.x>=Math.max(...group.map(r=>r.end))-3)right=Math.min(f.x,right)
     else if(f.x+f.w<=Math.min(...group.map(r=>r.x))+3)x=Math.max(x,f.x+f.w)
    }
    if(bottom-y<8||right-x<10){pg.uncertain=true;group=[];return}
    const box={k:kind,label,x,y,w:right-x,h:bottom-y,...(follow?{follow:true}:{})}
    if(kind==='item')item=box
    if(item&&group.filter(r=>/^[a-e]\s*[.)]/i.test(r.s)).length>=3)item.choice=true
    pg.boxes.push(box)
    group=[]
   }
   for(const row of rows){
    const n=identify(row,c)
    if(n){
     if(n!==number+1)return null
     flush()
     number=n;kind='item';label='Questão '+n;follow=false
    }
    const fixed=rule(row.s)||/^(?:refer[eê]ncias?|fontes?|cr[eé]ditos?)\s*[:.]/i.test(row.s)||/^atividades?\s*[_—–.\- ]*$/i.test(row.s)||protectedImage(p,row)
    if(fixed){
     if(n)return null
     flush();continue
    }
    const last=group.at(-1)
    if(last&&(row.y-last.bottom>normal*1.2||(p.figures||[]).some(f=>f.x<c.r&&f.x+f.w>c.l&&f.y>=last.base-2&&f.y+f.h<row.base)))flush()
    if(!number){
     if(isHeading(row)||last&&isHeading(last)||last&&row.y-last.bottom>normal*.43)flush()
     if(!group.length){
      kind='text'
      label=isHeading(row)?'Subtítulo curto '+(++heading):'Parágrafo do texto-base '+(heading?'da seção '+heading:'introdutório')
     }
    }else if(!n&&!group.length){
     kind='blank';follow=true;label='Continuação da questão '+number
    }
    group.push(row)
   }
   flush()
  }
  if(pg.uncertain||!pg.boxes.length)return null
  annotate(pg,p)
 }
 if(!number||pages.reduce((n,p)=>n+p.boxes.length,0)>120)return null
 if(pages.some(p=>p.boxes.some((b,i)=>p.boxes.slice(i+1).some(a=>intersect(a,b)))))return null
 return {v:2,theme:1,structured:true,columns:hasColumns?2:1,total:number,pages,description:'Leitura por coluna, respeitando a numeração e a posição dos textos, figuras e linhas de resposta.'}
}
export function intersect(a,b){
 return Math.min(a.x+a.w,b.x+b.w)>Math.max(a.x,b.x)&&Math.min(a.y+a.h,b.y+b.h)>Math.max(a.y,b.y)
}
export function activeLayout(v,source){
 const pages=[],included=[]
 for(const [i,p] of v.pages.entries()){
  if(p.skip)continue
  const {skip,...page}=p
  included.push(source[i]);pages.push(page)
 }
 return {layout:{...v,pages,total:pages.flatMap(p=>p.boxes).filter(b=>b.k==='item').length},included}
}

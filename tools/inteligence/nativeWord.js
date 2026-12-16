// Keep the OOXML package. Only change selected ranges in existing paragraphs.
import {unzipSync,zipSync,strFromU8,strToU8} from 'fflate'
const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const M='http://schemas.openxmlformats.org/officeDocument/2006/math'
const nodes=(el,k)=>Array.from(el.getElementsByTagNameNS(W,k))
const read=bytes=>{
 const s=strFromU8(bytes)
 if(/<!DOCTYPE|<!ENTITY/i.test(s))throw Error('docx')
 const xml=new DOMParser().parseFromString(s,'application/xml')
 if(xml.querySelector('parsererror'))throw Error('docx')
 return xml
}
export const decodeWord=data=>Uint8Array.from(atob(data),c=>c.charCodeAt(0))
export function encodeWord(bytes){
 let s=''
 for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768))
 return btoa(s)
}
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const local=(p,k)=>Array.from(p.children).find(ch=>ch.localName===k)
const ancestor=(el,k)=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.localName===k)return p}
const value=p=>nodes(p,'t').filter(t=>ancestor(t,'p')===p).map(t=>t.textContent).join('')
const numbered=/^\s*(?:(?:quest[ãa]o|exerc[ií]cio|item)\s*(?:n[º°.]?\s*)?)?\d{1,2}\s*(?:[.):–-]|º\s*[-–.])\s*/i
const marker=/\{\{([^{}]{1,82})\}\}|\[\[([^\[\]]{1,82})\]\]/g
const planName=/^(?:objetivos?|conteudos?|duracao|habilidades?|recursos?|metodologia|procedimentos?|desenvolvimento|tema|avaliacao|competencias?|componente curricular|estrategias?|atividades?|periodo|disciplina|referencias?|unidade tematica|objeto de conhecimento)\b/
const school=/^(?:escola|instituicao|unidade escolar|school)\b/
const fixed=/^(?:nome|professor|professora|data|estudante|aluno|aluna|nota|resposta|calculos?|turma|assinatura)\b/
function placeholderKind(tag,kind){
 const s=norm(tag)
 if(school.test(s))return 'school'
 if(/^(titulo|title)$/.test(s))return 'title'
 if(/^(?:ano|serie|turma|etapa|grau)$/.test(s))return 'grade'
 if(/^(?:numero|nº|numero da atividade)$/.test(s))return 'number'
 if(kind==='activity'&&/^(?:q|questao|exercicio|enunciado|item|pergunta)(?:[\s_-]*\d+)?$/.test(s))return 'item'
 if(/^(?:orientacao|instrucoes|introducao|intro)$/.test(s)&&kind==='activity')return 'intro'
 return 'text'
}
export function readWord(bytes,kind){
 let budget=48000000,n=0
 const files=unzipSync(bytes,{filter:f=>{
  if(++n>2200||(budget-=f.originalSize)<0||/(^|\/)\.\.\/|^\/|vbaProject|activeX|embeddings\//i.test(f.name))throw Error('docx')
  return true
 }})
 if(!files['word/document.xml']||!files['[Content_Types].xml']||/macroEnabled/i.test(strFromU8(files['[Content_Types].xml'])))throw Error('docx')
 const parts=['word/document.xml',...Object.keys(files).filter(p=>/^word\/(?:header|footer)\d*\.xml$/.test(p)).sort()]
 const docs={},blocks=[],fields=[],info=[]
 let columns=1
 for(const part of parts){
  const doc=docs[part]=read(files[part]),body=part===parts[0]
  if(nodes(doc,'cols').some(el=>Number(el.getAttributeNS(W,'num'))>1))columns=2
  let lastLabel='',previousQuestion=false
  for(const p of nodes(doc,'p')){
   const raw=value(p),s=raw.trim(),t=norm(s)
   const cell=ancestor(p,'tc'),row=cell&&ancestor(cell,'tr'),tbl=row&&ancestor(row,'tbl')
   const ci=cell?[...row.children].filter(n=>n.localName==='tc').indexOf(cell):-1
   const ri=row?[...tbl.children].filter(n=>n.localName==='tr').indexOf(row):-1
   const title=nodes(p,'pStyle')[0]?.getAttributeNS(W,'val')||''
   const numbering=nodes(p,'numPr').length>0
   const firstCell=cell&&nodes(cell,'p')[0]===p
   const colLabel=tbl&&nodes(tbl,'tr')[0]&&nodes(nodes(tbl,'tr')[0],'tc')[ci]
   const label=colLabel?nodes(colLabel,'t').map(n=>n.textContent).join('').trim():''
   const left=cell?nodes(nodes(row,'tc')[0],'t').map(n=>n.textContent).join('').trim():''
   const where=cell?'Tabela, linha '+(ri+1)+', coluna '+(ci+1):body?'Parágrafo':'Cabeçalho ou rodapé'
   if(!s&&!firstCell&&!numbering&&!lastLabel)continue
   const props={p,raw,part,numbering}
   function add(k,name,start=0,end=raw.length,slot=false){
    const id=blocks.length
    blocks.push({...props,start,end,slot})
    fields.push({id,k,label:(name||where).slice(0,85)})
    info.push({id,where,content:(slot?raw.slice(start,end):s).slice(0,150),hint:(name||where).slice(0,85),suggested:k,slot})
   }
   const marks=[...raw.matchAll(marker)]
   if(marks.length){
    for(const m of marks)add(placeholderKind(m[1]||m[2],kind),m[1]||m[2],m.index,m.index+m[0].length,true)
    lastLabel='';previousQuestion=false;continue
   }
   if(!body||!s&&nodes(p,'drawing').length||nodes(p,'fldChar').length||nodes(p,'instrText').length)continue
   const prefix=raw.match(numbered)?.[0]||''
   const colon=raw.indexOf(':')
   const prominent=!info.length&&s.length<170&&!prefix&&!fixed.test(t)&&!school.test(t)&&
    nodes(p,'sz').some(n=>Number(n.getAttributeNS(W,'val'))>=28)&&nodes(p,'b').length>0
   if(!cell&&(prominent||/^(?:Title|Titulo|T.tulo)$/i.test(title)||!info.length&&/^(atividade|plano de aula|planejamento|avaliacao|lista de exercicios|prova)\b/.test(t)))add('title','Título')
   else if(school.test(t)&&colon>=0&&/^[_ .-]*$/.test(raw.slice(colon+1))&&!/\b(?:data|turma|professor)\b/.test(t))add('school','Escola',colon+1)
   else if(fixed.test(t)||/^[_ .-]{3,}$/.test(s))add('keep',s||where)
   else if(kind==='activity'&&(prefix||numbering||firstCell&&!s&&ri>0&&/quest|atividade|exerc/i.test(label))){
    add('item','Questão '+(fields.filter(b=>b.k==='item').length+1),prefix.length)
    previousQuestion=true;lastLabel='';continue
   }else if(kind==='activity'&&previousQuestion&&/^[a-e][.)]\s/i.test(t))add('blank','Alternativa antiga')
   else if(kind==='activity'&&/^(resolva|mostre|leia|orientacoes|instrucoes|calcule|responda|observe)\b/.test(t)&&!previousQuestion)add('intro','Instruções')
   else if(kind!=='activity'&&cell&&firstCell&&ci>0&&planName.test(norm(left))&&(!planName.test(t)||ri>0))add('text',left)
   else if(kind!=='activity'&&cell&&firstCell&&ri>0&&label&&(!s||planName.test(norm(label))))add('text',label+' · '+(left&&ci>0?left:'Linha '+(ri+1)))
   else if(kind!=='activity'&&colon>0&&colon<55&&planName.test(t)&&(raw.slice(colon+1).trim()||!p.nextElementSibling||planName.test(norm(value(p.nextElementSibling)))))add('text',raw.slice(0,colon),colon+1)
   else if(kind!=='activity'&&lastLabel&&!planName.test(t)){add('text',lastLabel);lastLabel=''}
   else{
    add('keep',s||where)
    lastLabel=kind!=='activity'&&!cell&&planName.test(t)&&t.length<65?s:''
   }
  }
 }
 return {files,docs,fields,blocks,info,columns}
}
export function wordMap(parsed,kind){
 const boxes=parsed.fields.filter(b=>b.k!=='keep').map(b=>({...b}))
 const total=boxes.filter(b=>b.k==='item').length
 return {v:3,ref:'',total,columns:parsed.columns,pages:[{boxes}],description:'Documento do Word com campos editáveis. Preserve os títulos e a ordem dos campos.',kind}
}
export function reviewWord(el,parsed,kind){
 el.hidden=false;el.replaceChildren()
 const description=document.createElement('p')
 description.textContent='Confira os campos que serão substituídos. Mantenha como “Preservar” o que deve ficar igual ao original.'
 el.append(description)
 const options={keep:'Preservar',title:'Título',school:'Escola',grade:'Série',number:'Nº da atividade',...(kind==='activity'?{intro:'Instruções',item:'Questão'}:{}),text:'Conteúdo',blank:'Limpar'}
 const list=document.createElement('div');list.className='wordFields'
 for(const row of parsed.info){
  const item=parsed.fields[row.id],label=document.createElement('label'),s=document.createElement('span'),pick=document.createElement('select')
  s.textContent=row.content||row.hint||row.where;s.className='raw'
  for(const [k,v] of Object.entries(options))pick.add(new Option(v,k))
  pick.value=item.k
  pick.onchange=()=>{item.k=pick.value;label.dataset.use=pick.value}
  label.dataset.use=item.k;label.append(s,pick);list.append(label)
 }
 el.append(list)
}
function element(doc,ns,tag,children=[]){
 const e=doc.createElementNS(ns,(ns===W?'w:':'m:')+tag)
 e.append(...children);return e
}
function mathRun(doc,formula){
 const m=(tag,...children)=>element(doc,M,tag,children)
 const literal=t=>m('r',m('t',t))
 const convert=node=>{
  const kids=[...node.children].map(convert),tag=node.localName
  if(tag==='mfrac')return m('f',m('num',kids[0]),m('den',kids[1]))
  if(tag==='msup'||tag==='msub')return m(tag==='msup'?'sSup':'sSub',m('e',kids[0]),m(tag==='msup'?'sup':'sub',kids[1]))
  if(tag==='msubsup')return m('sSubSup',m('e',kids[0]),m('sub',kids[1]),m('sup',kids[2]))
  if(tag==='msqrt'||tag==='mroot'){
   const hide=m('degHide');hide.setAttributeNS(M,'m:val',tag==='msqrt'?'1':'0')
   return m('rad',m('radPr',hide),m('deg',...(tag==='mroot'?[kids[1]]:[])),m('e',...(tag==='msqrt'?kids:[kids[0]])))
  }
  if(tag==='mspace')return literal(' ')
  if(!kids.length)return literal(node.textContent)
  const frag=doc.createDocumentFragment();frag.append(...kids);return frag
 }
 const holder=document.createElement('span')
 window.temml.render(formula,holder,{trust:false,throwOnError:true,maxSize:[30,30],maxExpand:200})
 return m('oMath',convert(holder.querySelector('math')))
}
function writeText(p,from,to,replacement,formulas){
 const doc=p.ownerDocument,all=nodes(p,'t').filter(t=>ancestor(t,'p')===p)
 const w=(tag,...kids)=>element(doc,W,tag,kids)
 const text=value=>{const e=w('t',value);e.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');return e}
 let pos=0,first,last,offset=0,tail=''
 for(const t of all){
  const a=pos,b=a+t.textContent.length;pos=b
  if(!first&&(from<b||from===to&&from===b)){first=t;offset=from-a}
  if(!first)continue
  if(to<=b){tail=t.textContent.slice(to-a);last=t;break}
  if(t!==first)t.textContent=''
 }
 const run=first&&ancestor(first,'r'),style=run&&local(run,'rPr')
 const make=(...children)=>w('r',...(style?[style.cloneNode(true)]:[]),...children)
 const insert=[]
 for(const part of replacement.split(/(⟬II\d+⟭|\n)/g).filter(Boolean)){
  const item=formulas[Number(part.match(/^⟬II(\d+)⟭$/)?.[1])-1]
  if(item){
   try{insert.push(mathRun(doc,item.raw));continue}catch{}
  }
  insert.push(make(part==='\n'?w('br'):text(item?.raw||part)))
 }
 if(!run){p.append(...insert);return}
 first.textContent=first.textContent.slice(0,offset)
 first.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve')
 if(last&&last!==first)last.textContent=tail
 else if(tail)insert.push(make(text(tail)))
 run.after(...insert)
}
// Only edit drawings in the main document, never in headers or footers. Use
// new image relationships so a shared school emblem is never overwritten.
function putPanels(files,doc,edits,drawings,columns){
 const root=nodes(doc,'body')[0]
 const paragraphs=nodes(root,'p')
 const variable=new Set(edits.filter(e=>['item','intro','text','blank'].includes(e.k)).map(e=>e.block.p))
 const first=paragraphs.findIndex(p=>variable.has(p))
 if(first<0)return false
 const relFile='word/_rels/document.xml.rels',ctFile='[Content_Types].xml'
 const R='http://schemas.openxmlformats.org/officeDocument/2006/relationships',A='http://schemas.openxmlformats.org/drawingml/2006/main'
 const rels=files[relFile]?read(files[relFile]):read(strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>'))
 const ct=read(files[ctFile])
 const serialize=xml=>strToU8(new XMLSerializer().serializeToString(xml))
 const ids=new Set(Array.from(rels.documentElement.children,e=>e.getAttribute('Id')))
 const dest=paragraphs[first],title=edits.find(e=>e.k==='title'&&e.block.part==='word/document.xml')
 const limit=columns===2?2720000:5500000
 let uid=Math.max(0,...Array.from(doc.getElementsByTagNameNS('*','docPr'),n=>Number(n.getAttribute('id'))||0)),changed=false,n=0
 function drawing(pic,width,height){
  do{uid++}while(ids.has('rIdStudy'+uid)||files['word/media/study'+uid+'.png'])
  const id='rIdStudy'+uid,target='media/study'+uid+'.png'
  const scale=Math.min(width/pic.width,height/pic.height),cx=Math.floor(pic.width*scale),cy=Math.floor(pic.height*scale)
  files['word/'+target]=decodeWord(pic.data)
  const rel=rels.createElementNS(rels.documentElement.namespaceURI,'Relationship')
  rel.setAttribute('Id',id);rel.setAttribute('Type',R+'/image');rel.setAttribute('Target',target)
  rels.documentElement.appendChild(rel)
  const xml='<w:drawing xmlns:w="'+W+'" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="'+A+'" xmlns:r="'+R+'" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+uid+'" name="Intelligence '+uid+'"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="'+uid+'" name="study'+uid+'.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="'+id+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing>'
  const element=doc.importNode(read(strToU8(xml)).documentElement,true)
  element.getElementsByTagNameNS('*','docPr')[0].setAttribute('descr',pic.title||'')
  return element
 }
 const lower=title?paragraphs.indexOf(title.block.p)+1:first
 for(const [i,p] of paragraphs.entries()){
  if(i<lower&&!variable.has(p)&&!(i===first-1&&i>0&&!value(p)))continue
  for(const el of nodes(p,'drawing')){
   if(ancestor(el,'p')!==p||!el.getElementsByTagNameNS(A,'blip').length)continue
   const size=el.getElementsByTagNameNS('*','extent')[0]
   const w=Number(size?.getAttribute('cx'))||limit,h=Number(size?.getAttribute('cy'))||3200000
   if(!variable.has(p)&&(w<1050000||h<470000))continue
   const pic=drawings[n++]
   if(pic)el.replaceWith(drawing(pic,Math.min(limit,w),Math.min(5000000,h)))
   else el.remove()
   changed=true
  }
 }
 for(const pic of drawings.slice(n)){
  const p=doc.createElementNS(W,'w:p'),r=doc.createElementNS(W,'w:r')
  r.appendChild(drawing(pic,limit,3650000));p.appendChild(r)
  dest.before(p);changed=true
 }
 if(drawings.length){
  if(!Array.from(ct.documentElement.children).some(e=>e.getAttribute('Extension')?.toLowerCase()==='png')){
   const png=ct.createElementNS(ct.documentElement.namespaceURI,'Default')
   png.setAttribute('Extension','png');png.setAttribute('ContentType','image/png')
   ct.documentElement.insertBefore(png,ct.documentElement.firstChild)
   files[ctFile]=serialize(ct)
  }
  files[relFile]=serialize(rels)
 }
 return changed
}
export function makeWord(data,meta,sheet,title,formulas){
 const v=meta.visual,parsed=readWord(decodeWord(data),v.kind||meta.type)
 const {files,docs,blocks}=parsed
 const paper=sheet?.spec?.paper,questions=sheet?.items||[]
 let i=0,j=0
 const edits=[],modified=new Set()
 for(const field of v.pages[0].boxes){
  const block=blocks[field.id]
  if(!block)throw Error('wordField')
  const {k}=field
  let s=''
  if(k==='title')s=title||''
  if(k==='school')s=paper?.school||meta.header||'______________________________'
  if(k==='grade')s=sheet?.spec.grade||meta.grade||''
  if(k==='number')s=String(paper?.number||1)
  if(k==='intro')s=sheet?.intro||''
  if(k==='text')s=meta.fills?.[j++]||''
  if(k==='item'){
   const item=questions[i++]
   if(item)s=item.prompt+(item.choices||[]).map((choice,n)=>'\n'+String.fromCharCode(n+97)+') '+choice).join('')
  }
  if(block.start&&!block.slot&&block.raw[block.start-1]===':'&&s)s=' '+s
  edits.push({block,k,s})
 }
 if(sheet&&i!==questions.length)throw Error('wordCount')
 for(const {block,k,s} of edits.reverse()){
  const {p,part,start,end,slot}=block
  if(!slot&&['item','blank','text','intro'].includes(k)){
   for(const name of ['oMath','oMathPara'])for(const e of Array.from(p.getElementsByTagNameNS(M,name)))e.remove()

  }
  writeText(p,start,end,s,formulas);modified.add(part)
 }
 if(putPanels(files,docs['word/document.xml'],edits,meta.drawings||[],v.columns))modified.add('word/document.xml')
 for(const part of modified)files[part]=strToU8(new XMLSerializer().serializeToString(docs[part]))
 return zipSync(files,{level:6})
}

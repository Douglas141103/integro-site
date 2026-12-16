import {profileOf,numberLabel,optionLabel} from './styleFlow.js'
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
// Resolve the specimen's direct formatting, paragraph styles and inherited
// styles before discarding any of its body content.
function wordProfile(parsed){
 const {docs,files,fields,blocks,columns}=parsed
 const doc=docs['word/document.xml'],styles=files['word/styles.xml']?read(files['word/styles.xml']):null
 const attr=(o,k='val')=>o?.getAttributeNS(W,k)
 const table=new Map((styles?nodes(styles,'style'):[]).map(st=>[attr(st,'styleId'),st]))
 const def=styles&&nodes(styles,'docDefaults')[0]
 const spec=profileOf({columns,pages:[]})
 const first=nodes(doc,'sectPr').at(-1)
 if(first){
  const size=local(first,'pgSz'),mar=local(first,'pgMar'),cols=local(first,'cols')
  const dim=(o,k,base,lo,hi)=>Math.max(lo,Math.min(hi,Math.round(+attr(o,k)/20)||base))
  spec.w=dim(size,'w',595,360,1200);spec.h=dim(size,'h',842,420,1200)
  spec.margin=dim(mar,'left',35,21,58);spec.top=dim(mar,'top',31,19,55)
  spec.gap=dim(cols,'space',22,15,45)
  spec.separator=['1','true','on'].includes(attr(cols,'sep'))
 }
 const select=k=>fields.find(f=>f.k===k&&blocks[f.id].part==='word/document.xml')
 const sample=(k,base)=>{
  const f=select(k),p=f&&blocks[f.id].p
  const inherited=[]
  let key=(p&&attr(nodes(p,'pStyle')[0]))||'Normal'
  while(key&&table.has(key)&&inherited.length<10){
   const st=table.get(key);inherited.push(st);key=attr(nodes(st,'basedOn')[0])
  }
  const chain=[p,...inherited,def].filter(Boolean)
  const get=t=>chain.map(el=>nodes(el,t)[0]).find(Boolean)
  const font=get('rFonts'),size=Number(attr(get('sz')))/2,tone=attr(get('color'))
  const bool=(name,otherwise)=>get(name)?+!['0','off','false'].includes(attr(get(name))):otherwise
  const align=attr(get('jc'))
  return [attr(font,'ascii')||attr(font,'hAnsi')||base[0],size>=8&&size<=26?size:base[1],bool('b',base[2]),bool('i',base[3]),['left','right','center'].includes(align)?align:base[4],bool('caps',base[5]),/^[a-f0-9]{6}$/i.test(tone)?tone:base[6]]
 }
 spec.base=sample('intro',['Calibri',11,0,0,'left',0,'121618'])
 spec.question=sample('item',spec.base)
 spec.choice=sample('blank',spec.base)
 spec.heading=sample('title',[spec.base[0],16,1,0,'center',0,spec.base[6]])
 spec.subtitle=[spec.base[0],spec.base[1],1,0,'center',0,spec.base[6]]
 const q=select('item')
 if(q&&/^\d+\./.test(blocks[q.id].raw))spec.number='1.'
 spec.reading=!!select('text')
 return spec
}
export function wordMap(parsed,kind){
 const boxes=parsed.fields.filter(b=>b.k!=='keep').map(b=>({...b}))
 const total=boxes.filter(b=>b.k==='item').length
 if(kind==='activity'){
  const profile=wordProfile(parsed)
  const layout=parsed.info.some(b=>/^c[aá]lculos?$/i.test(b.content))?'math':boxes.some(b=>b.k==='blank')?'mixed':'lines'
  return {v:3,profile,ref:'',total:Math.min(16,total||5),columns:parsed.columns,pages:[{boxes:boxes.slice(0,120).map(({k,id})=>({k,id,label:k}))}],kind,layout}
 }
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
  const extension=pic.data.startsWith('/9j/')?'jpg':'png'
  do{uid++}while(ids.has('rIdStudy'+uid)||files['word/media/study'+uid+'.'+extension])
  const id='rIdStudy'+uid,target='media/study'+uid+'.'+extension
  const scale=Math.min(width/pic.width,height/pic.height),cx=Math.floor(pic.width*scale),cy=Math.floor(pic.height*scale)
  files['word/'+target]=decodeWord(pic.data)
  const rel=rels.createElementNS(rels.documentElement.namespaceURI,'Relationship')
  rel.setAttribute('Id',id);rel.setAttribute('Type',R+'/image');rel.setAttribute('Target',target)
  rels.documentElement.appendChild(rel)
  const xml='<w:drawing xmlns:w="'+W+'" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="'+A+'" xmlns:r="'+R+'" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+uid+'" name="Intelligence '+uid+'"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="'+uid+'" name="study'+uid+'.'+extension+'"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="'+id+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing>'
  const element=doc.importNode(read(strToU8(xml)).documentElement,true)
  element.getElementsByTagNameNS('*','docPr')[0].setAttribute('descr',pic.description||pic.title||'')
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
  if(pic.at){
   const run=doc.createElementNS(W,'w:r')
   run.appendChild(drawing(pic,pic.limit,pic.printMap?5450000:3100000));pic.at.appendChild(run);changed=true
   continue
  }
  const p=doc.createElementNS(W,'w:p'),r=doc.createElementNS(W,'w:r')
  r.appendChild(drawing(pic,limit,3650000));p.appendChild(r)
  dest.before(p);changed=true
 }
 if(drawings.length){
  for(const ext of new Set(drawings.map(d=>d.data.startsWith('/9j/')?'jpg':'png')))if(!Array.from(ct.documentElement.children).some(e=>e.getAttribute('Extension')?.toLowerCase()===ext)){
   const png=ct.createElementNS(ct.documentElement.namespaceURI,'Default')
   png.setAttribute('Extension',ext);png.setAttribute('ContentType',ext==='jpg'?'image/jpeg':'image/png')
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

// Replace the body in a copy of the actual OOXML package. Retain the style
// definitions, paper settings, and institutional headers and footers.
export function composeWord(bytes,meta,sheet,formulas,photo){
 const parsed=readWord(bytes,'activity')
 const {files,docs,blocks,fields}=parsed
 const part='word/document.xml',doc=docs[part],body=nodes(doc,'body')[0]
 const v=meta.visual,profile=v.v===3&&!v.profile?wordProfile(parsed):profileOf(v)
 const paper=sheet.spec.paper,pair=paper.columns===2
 const names=({en:['Worksheet','Name','Class','Date','School','Answer','Calculations'],de:['Arbeitsblatt','Name','Klasse','Datum','Schule','Antwort','Rechenweg'],es:['Actividad','Nombre','Clase','Fecha','Escuela','Respuesta','Cálculos']})[sheet.lang]||['Atividade','Estudante','Turma','Data','Escola','Resposta','Cálculos']
 const [task,student,grade,date,school,answer,calc]=names
 const id=task+(sheet.subject&&sheet.lang==='pt-BR'?' de '+sheet.subject:'')+' '+paper.number+'  ·  '+sheet.spec.grade
 const serialize=node=>strToU8(new XMLSerializer().serializeToString(node))
 const w=(tag,attrs={},children=[])=>{
  const node=element(doc,W,tag,children)
  for(const [name,val] of Object.entries(attrs))node.setAttributeNS(W,'w:'+name,String(val))
  return node
 }
 const sect=nodes(body,'sectPr').at(-1)?.cloneNode(true)||w('sectPr')
 const oldCols=local(sect,'cols'),count=pair?2:1
 const cols=w('cols',{num:count,space:Math.round(profile.gap*20),sep:pair&&profile.separator?1:0,equalWidth:1})
 if(oldCols)oldCols.replaceWith(cols);else sect.append(cols)
 if(!paper.header)for(const el of nodes(sect,'headerReference'))el.remove()
 const header=paper.header&&nodes(sect,'headerReference').length
 const label={school:paper.school||'______________________',title:sheet.title,grade:sheet.spec.grade,number:String(paper.number)}
 const modified=new Set()
 for(const f of fields.slice().reverse()){
  const block=blocks[f.id]
  if(block.part===part||!block.slot)continue
  writeText(block.p,block.start,block.end,label[f.k]||'',formulas)
  modified.add(block.part)
 }
 for(const key of modified)files[key]=serialize(docs[key])
 if(v.v!==3){
  const pg=w('pgSz',{w:Math.round(profile.w*20),h:Math.round(profile.h*20)})
  const inset=Math.round(profile.margin*20)
  const margins=w('pgMar',{top:Math.round(profile.top*20),left:inset,right:inset,bottom:inset,header:200,footer:200,gutter:0})
  for(const el of ['pgSz','pgMar'])local(sect,el)?.remove()
  cols.before(pg,margins)
  if(profile.frame!=='none')cols.before(w('pgBorders',{offsetFrom:'page'},['top','left','bottom','right'].map(n=>w(n,{val:profile.frame==='dash'?'dashed':'single',sz:8,space:15,color:'303636'}))))
 }
 // Remove image links from the discarded body only. Header/footer parts
 // have their own relationships and can share the same media.
 const relPath='word/_rels/document.xml.rels'
 if(files[relPath]){
  const rels=read(files[relPath])
  const shared=Object.keys(files).filter(name=>name!==relPath&&name.endsWith('.rels')).map(path=>strFromU8(files[path])).join(' ')
  let removed=false
  for(const link of Array.from(rels.documentElement.children)){
   const target=link.getAttribute('Target')||''
   if(!link.getAttribute('Type')?.endsWith('/image')||!/^media\/[a-z0-9_.-]+$/i.test(target))continue
   if(!shared.includes(target))delete files['word/'+target]
   link.remove();removed=true
  }
  if(removed)files[relPath]=serialize(rels)
 }
 body.replaceChildren()
 const row=(str,role='base',opt={})=>{
  const [family,pt,heavy,italic,align,caps,color]=profile[role]
  const pPr=w('pPr')
  if(opt.keep)pPr.append(w('keepNext'))
  pPr.append(w('keepLines'))
  if(opt.line)pPr.append(w('pBdr',{},['bottom','between'].map(k=>w(k,{val:'single',sz:4,space:1,color:'83898B'}))))
  pPr.append(w('spacing',{before:opt.before||0,after:opt.after??95,line:opt.line?320:Math.round(220*profile.leading),lineRule:'auto'}),w('jc',{val:opt.align||align}))
  const rPr=w('rPr',{},[w('rFonts',{ascii:family,hAnsi:family,cs:family})])
  if(heavy)rPr.append(w('b'))
  if(italic)rPr.append(w('i'))
  if(caps)rPr.append(w('caps'))
  rPr.append(w('color',{val:color}),w('sz',{val:Math.round((opt.pt||pt)*2)}))
  const p=w('p',{},[pPr,w('r',{},[rPr,w('t')])])
  writeText(p,0,0,str,formulas);body.append(p)
  return p
 }
 if(paper.header){
  if(!header&&paper.school)row(paper.school,'subtitle',{align:'center',keep:true})
  row(id,'subtitle',{keep:true})
  if(!header&&!paper.school)row(school+'  __________________________________________','base',{keep:true})
  row(student+'  _____________________________     '+grade+'  ______    '+date+'  ___/___/____','base',{pt:10,keep:true})
  if(!header&&profile.head==='box'&&sheet.lang==='pt-BR')row('Professor(a)  _________________________________________','base',{pt:10,keep:true})
 }
 row(sheet.title,'heading',{keep:true,after:100})
 const intro=row(sheet.intro,'base',{after:170,align:'center',keep:!pair})
 if(pair){
  const top=sect.cloneNode(true)
  local(top,'cols').replaceWith(w('cols',{num:1}))
  local(intro,'pPr').append(top)
  local(sect,'type')?.remove()
  const mark=w('type',{val:'continuous'})
  if(local(sect,'pgSz'))local(sect,'pgSz').before(mark);else sect.prepend(mark)
 }
 const art=[...(meta.drawings||[])]
 if(photo)art.push(photo)
 const drawings=[]
 const cw=(profile.w-2*profile.margin-(pair?profile.gap:0))/(pair?2:1)
 function insert(n){
  for(const pic of art.filter(p=>p.before===n)){
   const at=row('','base',{align:'center',keep:true,after:70})
   drawings.push({...pic,at,limit:Math.floor(cw*12450)})
   if(pic.kind==='photo'&&pic.title)row(pic.title,'base',{align:'center',keep:true,pt:9})
  }
 }
 insert(0)
 for(const section of sheet.reading||[]){
  if(section.heading)row(section.heading,'subtitle',{keep:true,after:55})
  row(section.text,'base',{after:175})
 }
 for(const [i,it] of sheet.items.entries()){
  insert(i+1)
  row(numberLabel(i+1,profile.number)+' '+it.prompt,'question',{keep:true,before:80,after:65})
  if(it.space==='choice'){
   it.choices.forEach((text,j)=>row(optionLabel(j,profile.option)+' '+text,'choice',{keep:j<it.choices.length-1,after:j===it.choices.length-1?160:34}))
  }else{
   if(it.space==='math')row(calc,'base',{keep:true,pt:9,after:1150})
   const n=it.space==='math'?2:Math.max(profile.lines,/(?:explique|justifique|compare|escreva|descreva|argumente)/i.test(it.prompt)?4:2)
   for(let j=0;j<n;j++)row(j===0&&it.space==='math'?answer:' ','base',{line:true,pt:9,keep:j!==n-1,after:j===n-1?160:35})
  }
 }
 body.append(sect)
 if(drawings.length)putPanels(files,doc,[{k:'item',block:{p:drawings[0].at}}],drawings,count)
 files[part]=serialize(doc)
 return zipSync(files,{level:6})
}

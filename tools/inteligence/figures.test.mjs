import {test} from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {geometry} from './chart.js'
import {unpackFigures,preparePanels} from './studyPanels.js'

// Minimal SOF records are sufficient for a simulated provider, never sent to a browser.
const jpeg=i=>Buffer.from([255,216,255,192,0,11,8,0,10,0,10,1,i,17,0,255,217]).toString('base64')
const map={kind:'map',title:'Mar Egeu',art:'um navio grego',before:1,nodes:[{label:'Creta',lon:24.93,lat:35.22,mark:'island'},{label:'Rodes',lon:28.22,lat:36.2,mark:'island'}]}
const chart={kind:'column',title:'Transporte',unit:'Vasos',art:'uma ânfora de barro',before:2,points:[{label:'A',value:24},{label:'B',value:12}]}
const scene={kind:'scene',title:'No porto',art:'o carregamento de mercadorias',description:'Pessoas carregam mercadorias num porto.',before:3}
const figures=[map,chart,scene]
const items=['Localize a ilha no mapa.','Compare as quantidades.','Descreva o trabalho.'].map(prompt=>({prompt,choices:[],space:'lines'}))
const sheet={grade:'6º ano',topic:'Grécia Antiga',level:'progressive',layout:'lines',count:3}
const request={op:'ask',mode:'pedagogy',edu:{type:'activity',art:'auto',figures:1,composition:2},question:'Grécia Antiga com mapa, gráfico de colunas e uma cena no porto',token:'stub',file:'activity',worksheet:sheet}
let api
globalThis.Deno={env:{get:()=> 'stub'},serve:f=>api=f}
const source=await build({entryPoints:[process.env.II_ENTRY||new URL('../../supabase/functions/integro-inteligence/index.ts',import.meta.url).pathname],platform:'node',format:'esm',write:false,bundle:true})
await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64'))
async function exercise({q=request,panels=figures,failure,available=1500000,doc,invalid=[],draft,final=items,reject=false}={}){
 let finish,holds=0,attempts=0
 const images=[],specs=[],calls=[],events=[]
 globalThis.fetch=async (url,opts)=>{
  const d=JSON.parse(opts.body)
  if(url.endsWith('/responses')){
   const f=d.text.format,plan=f.name==='plan'
   calls.push(d);events.push(plan?"plan":"assemble")
   if(!plan){specs.push(f.schema);attempts++}
   const text=JSON.stringify(plan?{overview:'Síntese para o professor',outline:'Tema atual',type:'activity',grade:'6º ano',template:0,art:'',caption:'',...draft}:
    {title:'Comércio',intro:'Responda às questões.',items:final,key:'',reviews:draft&&JSON.parse(typeof d.input==="string"?d.input:d.input[0].content[0].text).figuras?.map((_,j)=>({id:j+1,usable:!reject,evidence:'Elementos legíveis'})),document:doc,panels:invalid[attempts-1]||panels})
   return Response.json({usage:{input_tokens:60,output_tokens:200},output:[{content:[{type:'output_text',text}]}]})
  }
  if(url.endsWith('/images/generations')){
   const i=figures.findIndex(f=>d.prompt.includes(f.art))
   images.push(d);events.push('image')
   if(failure===i)return Response.json({error:{code:'content_policy_violation'}},{status:400})
   await new Promise(r=>setTimeout(r,3-i))
   return Response.json({data:[{b64_json:jpeg(i)}],usage:{input_tokens:100,output_tokens:1000}})
  }
  if(d.cmd==='reserve')return Response.json({ticket:'ticket',available,context:[{question:'Roma Antiga',answer:'Coliseu'}]})
  if(d.cmd==='models')return Response.json({models:[]})
  if(d.cmd==='reserve_art')holds++
  if(d.cmd==='finish')finish=d.p
  return Response.json({ok:true})
 }
 const res=await api(new Request('https://test.invalid/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(q)}))
 return {res:await res.json(),finish,holds,images,specs,attempts,calls,events}
}
test('Criar Imagem vincula artes distintas ao mapa, ao gráfico e à questão, mesmo fora da ordem de conclusão',async()=>{
 const {res,images,holds,finish,specs}=await exercise()
 assert.equal(res.err,undefined)
 assert.equal(res.teaching.artStatus,'ready')
 assert.equal(images.length,3)
 assert.ok(images.slice(0,2).every(x=>x.model==='gpt-image-2.6-sunburst'&&x.complexity==='high'))
 assert.equal(holds,1)
 assert.ok(images.every(x=>x.output_format==='jpeg'&&x.model.startsWith('gpt-image-')&&!/Roma|Coliseu|Responda|Creta|Rodes|24|stub|6º/.test(x.prompt)))
 const forms=specs[0].properties.panels.items.anyOf
 assert.equal(new Set(forms.map(f=>Object.keys(f.properties)[0])).size,forms.length)
 assert.deepEqual(res.teaching.panels.map(x=>x.before),[1,2,3])
 assert.deepEqual(unpackFigures(res.teaching.panels,finish.picture),[jpeg(0),jpeg(1),jpeg(2)])
 assert.equal(finish.picture,res.picture)
 assert.equal(finish.artCost,91500)
 assert.deepEqual(finish.metering.map(x=>x.stage),['plan','document','illustration','illustration','illustration'])
 assert.equal(res.teaching.panels[1].art,undefined)
})
test('Falha parcial preserva o índice, os dados e a cobrança apenas das imagens recebidas',async()=>{
 const {res,finish}=await exercise({failure:1})
 assert.equal(res.teaching.artStatus,'partial')
 assert.deepEqual(unpackFigures(res.teaching.panels,res.picture),[jpeg(0),null,jpeg(2)])
 assert.equal(finish.artCost,61000)
 assert.deepEqual(res.teaching.panels[1].points,chart.points)
 assert.throws(()=>unpackFigures(res.teaching.panels,null))
})
test('Sem imagem e gabarito não chamam o gerador nem reservam saldo de imagens',async()=>{
 for(const q of [{...request,edu:{...request.edu,art:'no'}},{...request,question:'Sem imagens, por favor.'},{...request,file:'',edu:{...request.edu,type:'key'}}]){
  const {res,images,specs,holds,finish}=await exercise({q,doc:'# Respostas'})
  assert.equal(res.err,undefined)
  assert.equal(specs[0].properties.panels,undefined)
  assert.deepEqual(res.teaching.panels,[])
  assert.equal(images.length+holds+finish.artCost,0)
 }
})
test('Saldo baixo mantém os dados e a descrição sem cobrar ilustrações',async()=>{
 const {res,images,holds,finish}=await exercise({available:29000})
 assert.equal(res.teaching.artStatus,'quota')
 assert.equal(res.teaching.panels[2].description,scene.description)
 assert.equal(images.length+holds+finish.artCost,0)
 assert.equal(res.picture,undefined)
})
test('O servidor rejeita coordenadas, gráficos e números de questão inconsistentes antes de pedir imagens',async()=>{
 const bad=[{...map,nodes:[...map.nodes,{label:'X',lat:230,lon:20,mark:'city'}]}, {...chart,points:[chart.points[0],chart.points[0]]},{...scene,before:4}]
 for(const [i,v] of bad.entries()){
  const panels=figures.map((p,j)=>i===j?v:p)
  const result=await exercise({invalid:[panels]})
  assert.equal(result.attempts,2)
  assert.equal(result.images.length,3)
 }
 const badRequest=await exercise({panels:figures.concat(scene)})
 assert.equal(badRequest.images.length,0)
 assert.equal(badRequest.res.err,'provider')
})
test('Guias conservam as figuras na posição do texto. Marcadores inválidos não geram cobranças de imagem',async()=>{
 const fields={q:{...request,file:'',edu:{...request.edu,type:'guide'}},panels:figures.map(f=>({...f,before:0}))}
 const r=await exercise({...fields,doc:'# Guia\n\n[[FIG1]]\n\nA\n\n[[FIG2]]\n\nB\n\n[[FIG3]]\n\nC'})
 assert.equal(r.images.length,3)
 const bad=await exercise({...fields,doc:'[[FIG2]] [[FIG2]] [[FIG3]]'})
 assert.equal(bad.holds,0)
})
test('Prévia, PDF e Word utilizam o mesmo conjunto sem trocar a ordem das figuras e sem repetir a composição',async()=>{
 const {res}=await exercise({failure:1})
 let renders=0
 const loader=async()=>({composeFigure:(p,data)=>{renders++;return {...p,data}}})
 const list=await Promise.all(['pdf','docx','preview'].map(()=>preparePanels({...res.teaching},res.worksheet,loader,res.picture)))
 assert.equal(list[0].drawings,list[1].drawings)
 assert.equal(list[0].drawings,list[2].drawings)
 assert.equal(renders,3)
 assert.deepEqual(list[0].drawings.map(p=>p.before),[1,2,3])
})
test('Colunas, barras e linhas respeitam o zero, os sinais e as proporções. Setores completam uma volta',()=>{
 const sample=values=>values.map(value=>({value}))
 for(const kind of ['line','bar','column']){
  const a=geometry(kind,sample([-4,0,4,8]))
  assert.equal(a.zero,a.items[1].position)
  assert.ok(Math.abs(a.items[3].position-a.zero-2*(a.items[2].position-a.zero))<1e-9)
  assert.ok(a.items[0].position<a.zero)
  for(const values of [[0,0],[-3,-1],[0.1,0.2],[-12,2.75]])assert.ok(geometry(kind,sample(values)).items.every(i=>i.position>=0&&i.position<=1))
 }
 const p=geometry('pie',sample([1,2,1]))
 assert.deepEqual(p.map(v=>[v.start,v.end]),[[0,.25],[.25,.75],[.75,1]])
 assert.throws(()=>geometry('pie',sample([1,-1])))
 assert.throws(()=>geometry('pie',sample([0,0])))
})
const v2=(topic,count=1)=>({...request,question:topic,edu:{...request.edu,workflow:2},worksheet:{...sheet,count,topic}})
const panel=(p,before,action='observe')=>({...p,before,action})
const exerciseItem=prompt=>({prompt,space:'lines',choices:[]})
const hist={...map,nodes:[],title:'Treze Colônias',layer:'colonies1775',action:'paint',art:''}
const oldTopic='Pintar as divisões das 13 colônias em um mapa'
test('Planeja, produz as imagens, depois monta o texto com as imagens recebidas em ordem',async()=>{
 const q=v2('Atividade com mapa da Grécia, gráfico de colunas e duas ilustrações',4)
 const second={...scene,art:'oficina de cerâmica',description:'Um artesão modela vasos.'}
 const draft={steps:['localizar','ler','observar','ilustrar'],panels:[panel({...map,layer:'locations'},1),panel(chart,2),panel(scene,3),panel(second,4)]}
 const r=await exercise({q,draft,final:[...items,exerciseItem('Onde ocorre o trabalho?')]})
 assert.equal(r.res.err,undefined)
 assert.deepEqual(r.events,['plan','image','image','assemble'])
 assert.deepEqual(r.finish.metering.map(x=>x.stage),['plan','illustration','illustration','document'])
 assert.ok(r.calls[0].text.format.schema.properties.panels)
 assert.equal(r.calls[1].text.format.schema.properties.panels,undefined)
 assert.deepEqual(r.calls[1].input[0].content.filter(x=>x.type==='input_image').map(x=>x.image_url),[jpeg(2),jpeg(-1)].map(v=>'data:image/jpeg;base64,'+v))
 assert.equal(r.holds,1)
 assert.equal(r.finish.artCost,61000)
 assert.deepEqual(unpackFigures(r.res.teaching.panels,r.finish.picture),[null,null,jpeg(2),jpeg(-1)])
 assert.ok(r.images.every(x=>x.model==='gpt-image-2.6-sunburst'&&x.complexity==='high'))
})
test('Um mapa histórico, treze divisões e três grupos sem cobrança de vinhetas',async()=>{
 const r=await exercise({q:v2(oldTopic),draft:{steps:['Pintar'],panels:[hist,hist]},final:[exerciseItem('Pinte as áreas das colônias e complete a legenda.')]})
 assert.equal(r.res.err,undefined)
 assert.deepEqual(r.events,['plan','assemble'])
 assert.equal(r.finish.artCost+r.holds,0)
 assert.equal(r.res.teaching.workflow,2)
 assert.equal(r.res.teaching.panels.length,1)
 const [p]=JSON.parse(r.calls.at(-1).input).figuras
 assert.equal(p.layer,'colonies1775')
 assert.equal(new Set(Object.values(p.grupos).flat()).size,13)
 assert.equal(r.res.teaching.artStatus,'ready')
})
test('Bloqueia um mapa sem divisas, comandos incompatíveis e desenho ausente ou incompatível',async()=>{
 const bad=await exercise({q:v2('Mapa com as divisões das províncias do Império Romano para pintar'),draft:{steps:['Pintar'],panels:[{...hist,title:'Roma',layer:'locations'}]}})
 assert.equal(bad.res.err,'mapCoverage')
 assert.equal(bad.images.length,0)
 const split=await exercise({q:v2(oldTopic),draft:{steps:['Pintar'],panels:[hist]},final:[exerciseItem('Nos dois trechos do mapa, pinte o marcador de cada colônia.')]})
 assert.equal(split.res.err,'visualMismatch')
 const sample={q:v2('Ilustração do porto para colorir'),draft:{steps:['Pintar'],panels:[panel(scene,1,'paint')]},final:[exerciseItem('Pinte os barcos.')] }
 const ok=await exercise(sample)
 assert.equal(ok.res.err,undefined)
 assert.match(ok.images[0].prompt,/contornos pretos/)
 const failed=await exercise({...sample,failure:2})
 assert.equal(failed.res.err,'missingArt')
 assert.equal(failed.finish,undefined)
 const mismatch=await exercise({...sample,reject:true})
 assert.equal(mismatch.res.err,'visualMismatch')
 assert.equal(mismatch.images.length,1)
 assert.equal(mismatch.finish,undefined)
})
test('Mapa do Brasil e gráfico para colorir preservam dados e posições',async()=>{
 const r=await exercise({q:v2('Mapa das regiões brasileiras e gráfico de colunas para pintar',2),draft:{steps:['Pintar','Pintar'],panels:[{...hist,title:'Brasil',layer:'brazil'},panel(chart,2,'paint')]},final:[exerciseItem('Pinte cada região.'),exerciseItem('Pinte as colunas.')]})
 assert.equal(r.res.err,undefined)
 assert.ok(r.res.teaching.panels[0].regional)
 assert.deepEqual(r.res.teaching.panels[1].points,chart.points)
 assert.equal(r.holds,0)
})
test('Mapas de países para pintar usam divisões políticas, sem vinheta decorativa',async()=>{
 for(const [layer,title] of [['southAmerica','América do Sul'],['world','Mapa-múndi'],['africa','África']]){
  const r=await exercise({q:v2('Mapa para pintar países da '+title),draft:{steps:['Pintar'],panels:[{...hist,title,layer}]},final:[exerciseItem('Pinte as áreas dos países.')]})
  assert.equal(r.res.err,undefined)
  assert.equal(r.res.teaching.panels[0].layer,layer)
  assert.equal(r.images.length,0)
 }
})
test('Histórico com mapas norte e sul conserva índices originais, mas exibe um mapa e instrui pintar áreas',async()=>{
 const {restoreMap}=await import('./legacyMaps.js')
 const provinces=['norte','sul'].map(s=>({...map,title:'Treze Colônias: trecho '+s,generated:true}))
 const original='Nos dois trechos do mapa, pinte o marcador de cada colônia.'
 const turn={teaching:{figureVersion:1,panels:provinces},worksheet:{items:[exerciseItem(original)]},answer:original}
 const r=restoreMap(turn)
 assert.match(r.answer,/pinte a área/)
 assert.equal(r.worksheet.items[0].prompt,r.answer)
 assert.equal(turn.worksheet.items[0].prompt,original)
 assert.equal(r.teaching.panels[0].layer,'colonies1775')
 assert.equal(r.teaching.panels[1].skip,true)
 const list=await preparePanels(r.teaching,r.worksheet,async()=>({composeFigure:p=>p}),JSON.stringify({v:1,images:[jpeg(0),jpeg(1)]}))
 assert.equal(list.drawings.length,1)
})
const euTopic='Faça  uma atividade sobre a divisão territorial da união europeia para alunos do 8° ano , atividade de geografia acrescente mapa para que os alunos pintem e legendas o territorio'
const europeAsk=v2(euTopic,10)
europeAsk.worksheet={...europeAsk.worksheet,grade:'8º ano',layout:'mixed',paper:{columns:1,number:1,school:'',header:false}}
const euDraft={steps:['Pintura do mapa',...Array(9).fill('Análise das fronteiras')],panels:[{...hist,layer:'missing',title:'União Europeia',before:1}]}
const euItems=Array.from({length:10},(_,i)=>i===2?{prompt:'Que país pertence à UE?',space:'choice',choices:['Alemanha','Reino Unido','Ucrânia','Noruega']}:exerciseItem('Etapa '+(i+1)))
test('Pedido do 8º ano da captura. Camadas ausentes ou incorretas são reparadas antes de montar as dez questões',async()=>{
 for(const layer of ['world','locations','missing','eu27','omitted']){
  const q={...europeAsk,edu:{...europeAsk.edu,euAtlas:1}}
  const draft={...euDraft,panels:layer==='omitted'?[]:[{...euDraft.panels[0],layer,before:0}]}
  const r=await exercise({q,draft,final:euItems,reject:true})
  assert.equal(r.res.err,undefined)
  assert.equal(r.res.worksheet.items.length,10)
  assert.match(r.res.worksheet.items[0].prompt,/Pinte .*Complete a legenda/)
  assert.equal(r.res.teaching.panels.length,1)
  assert.equal(r.res.teaching.panels[0].layer,'eu27')
  assert.equal(r.res.teaching.panels[0].before,1)
  assert.equal(r.res.picture,undefined)
  assert.equal(r.finish.artCost+r.images.length+r.holds,0)
  const map=JSON.parse(r.calls[1].input).figuras[0]
  assert.equal(new Set(map.membros.split(', ')).size,27)
  assert.equal(map.fora.split(', ').length,5)
 }
})
test('A versão 1.6.1 recebe o mapa legível como imagem pronta sem cobrar ilustração',async()=>{
 const r=await exercise({q:europeAsk,draft:euDraft,final:euItems,reject:true})
 assert.equal(r.res.err,undefined)
 const [image]=unpackFigures(r.res.teaching.panels,r.res.picture)
 assert.ok(image.startsWith('/9j/')&&Buffer.from(image,'base64').length>100000)
 assert.equal(r.res.teaching.panels[0].kind,'scene')
 assert.equal(r.finish.artCost+r.holds+r.images.length,0)
})
test('A recuperação não ignora uma avaliação negativa para outra figura e nunca recria a imagem',async()=>{
 const sample={q:v2('Ilustração do porto para colorir'),draft:{steps:['Pintar'],panels:[panel(scene,1,'paint')]},final:[exerciseItem('Pinte os barcos.')],reject:true}
 const r=await exercise(sample)
 assert.deepEqual(r.events,['plan','image','assemble','assemble'])
 assert.equal(r.res.err,'visualMismatch')
 assert.equal(r.finish,undefined)
})
test('Uma atividade europeia sem pedido de mapa respeita a opção sem imagem',async()=>{
 const q={...europeAsk,edu:{...europeAsk.edu,art:'no'}}
 const r=await exercise({q,final:euItems})
 assert.equal(r.res.err,undefined)
 assert.deepEqual(r.res.teaching.panels,[])
 assert.equal(r.res.picture,undefined)
})
test('O projeto cartográfico da API define o mapa, os comparadores e a legenda da tarefa',async()=>{
 const ask=v2('Mapa da União Europeia para pintar e comparar com a Suíça. Legenda em branco.',1)
 const q={...ask,edu:{...ask.edu,euAtlas:1}}
 const cartography={title:'União Europeia e Suíça',compare:['CH','CH','DE','BAD'],labels:'iso',legend:'write'}
 const r=await exercise({q,draft:{steps:['Pintar'],cartography,panels:[{...hist,layer:'eu27'},scene]},final:[exerciseItem('Pinte os países.')]})
 assert.equal(r.res.err,undefined)
 assert.ok(r.calls[0].text.format.schema.required.includes('cartography'))
 assert.equal(r.res.teaching.panels.length,1)
 const [map]=r.res.teaching.panels
 assert.equal(map.legend,'write')
 assert.equal(map.title,cartography.title)
 assert.deepEqual(map.compare,['CH'])
 const prompt=r.res.worksheet.items[0].prompt
 assert.match(prompt,/CH \(Suíça\)/)
 assert.match(prompt,/Escreva o nome de cada grupo/)
 assert.doesNotMatch(prompt,/Ucrânia|Reino Unido/)
 assert.equal(JSON.parse(r.calls[1].input).figuras[0].fora,'CH Suíça')
 assert.deepEqual(r.events,['plan','assemble'])
})
test('Mapa mudo, sem legenda e sem siglas respeita o pedido mesmo se o modelo sugerir rótulos',async()=>{
 const ask=v2('Mapa mudo da União Europeia sem legenda para observar e localizar a Itália.')
 const q={...ask,edu:{...ask.edu,euAtlas:1}}
 const cartography={title:'<img src=x>',compare:['DE'],labels:'iso',legend:'named'}
 const r=await exercise({q,draft:{steps:['Localizar'],cartography,panels:[]},final:[exerciseItem('Localize a Itália pelo formato de bota.')]})
 assert.equal(r.res.err,undefined)
 const [map]=r.res.teaching.panels
 assert.deepEqual([map.blank,map.legend,map.title],[true,'none','Europa  /  União Europeia'])
 assert.match(JSON.parse(r.calls[1].input).figuras[0].conteudo,/Mapa mudo, sem siglas/)
 assert.equal(map.compare.length,5)
 assert.equal(r.images.length,0)
})

const ausText='Faça uma atividade sobre a divisão do mapa político da Austrália e suas regiões crie mapas para que o aluno pinte com legendas'
const aus={...v2(ausText,6),worksheet:{...europeAsk.worksheet,topic:ausText,count:6}}
const objective={actionForStudent:'Colorir cada território e montar a legenda.',mustShow:'Divisões territoriais com limites fechados.',leaveBlank:'Área interna de cada unidade e quadrados da legenda.'}
const admin=(country,title,before=1)=>({...hist,layer:'atlas',before,title,goal:objective,geography:{level:'admin1',country,units:[],labels:'numbers',legend:'names',groups:[]}})
const planAU={steps:['Pintar o mapa e a legenda','Localizar','Comparar','Identificar','Descrever','Argumentar'],panels:[admin('AUS','Austrália · Estados e territórios')]}
const finalAU=[exerciseItem('Pinte o mapa e complete a legenda.'),...euItems.slice(1,6)]
test('O pedido literal sobre a Austrália recebe oito áreas, uma ampliação e a imagem que o editor viu',async()=>{
 for(const panels of [planAU.panels,[],[{...hist,title:'Mapa indisponível',layer:'missing'}]]){
  const r=await exercise({q:aus,draft:{...planAU,panels},final:finalAU})
  assert.equal(r.res.err,undefined)
  assert.equal(r.res.worksheet.items.length,6)
  assert.deepEqual(r.events,['plan','assemble'])
  const [p]=r.res.teaching.panels
  assert.equal(p.kind,'scene')
  assert.equal(p.country,'AUS')
  assert.equal(p.units.filter(u=>u.type==='State').length,6)
  assert.equal(p.units.filter(u=>u.type==='Territory').length,2)
  assert.equal(p.legendEntries.length,8)
  assert.ok(p.enlarged.includes(p.units.find(u=>u.id==='AU-ACT').number))
  const [jpeg]=unpackFigures([p],r.res.picture)
  assert.ok(jpeg.startsWith('/9j/')&&jpeg.length>100000)
  assert.equal(r.calls[1].input[0].content[1].text.startsWith('Figura 1.'),true)
  assert.equal(r.calls[1].input[0].content[2].image_url,'data:image/jpeg;base64,'+jpeg)
  assert.equal(r.finish.artCost+r.holds,0)
 }
})
test('O mesmo projeto aceita outros países, grupos de países e legenda a preencher',async()=>{
 for(const [id,name,n] of [['CAN','Canadá',13],['DEU','Alemanha',16],['MEX','México',32],['JPN','Japão',47]]){
  const r=await exercise({q:v2('Mapa político para pintar com legenda em branco do '+name),draft:{steps:['Pintar'],panels:[admin(id,name)]},final:[finalAU[0]]})
  const [panel]=r.res.teaching.panels
  assert.equal(panel.units.length,n)
  assert.equal(panel.country,id)
  assert.deepEqual(panel.legendEntries,Array(n).fill(''))
 }
 const c=admin('','Países do Cone Sul')
 c.geography={level:'countries',units:['ARG','URY','CHL'],groups:[],labels:'numbers',legend:'names'}
 const r=await exercise({q:v2('Mapa para colorir Argentina, Chile e Uruguai'),draft:{steps:['Pintar'],panels:[c]},final:[finalAU[0]]})
 assert.equal(r.res.teaching.panels[0].units.length,3)
})
test('Cada imagem se mantém junto à questão e usa as divisões e as restrições planejadas',async()=>{
 const fraction={kind:'parts',before:2,form:'circle',columns:8,rows:1,copies:1,title:'Frações',action:'paint',art:'',goal:{...objective,mustShow:'Oito partes iguais'}}
 const s={...scene,before:1,goal:{actionForStudent:'Localizar o porto.',mustShow:'Um cais visto de frente',leaveBlank:'Céu sem nuvens'}}
 const r=await exercise({q:v2('Desenho de um porto e uma fração para pintar',2),draft:{steps:['Observar','Pintar'],panels:[s,fraction]},final:[exerciseItem('Localize o cais.'),exerciseItem('Pinte três das oito partes.') ]})
 assert.deepEqual(r.events,['plan','image','assemble'])
 assert.match(r.images[0].prompt,/Um cais visto de frente/)
 assert.match(r.images[0].prompt,/Céu sem nuvens/)
 const panels=r.res.teaching.panels
 assert.deepEqual(panels.map(p=>p.before),[1,2])
 const photos=unpackFigures(panels,r.res.picture)
 assert.equal(photos[0],jpeg(2));assert.ok(photos[1].startsWith('/9j/'))
 assert.equal(panels[1].columns,8)
 assert.equal(r.calls[1].input[0].content.filter(c=>c.type==='input_image').length,2)
})
test('O editor não pode trocar as áreas por pontos ou sugerir legenda ausente',async()=>{
 const r=await exercise({q:aus,draft:planAU,final:[exerciseItem('Pinte os marcadores e complete a legenda.'),...finalAU.slice(1)]})
 assert.equal(r.res.err,'visualMismatch')
 assert.equal(r.finish,undefined)
 assert.equal(r.images.length,0)
})
test('Uma atividade de ciências sobre estados físicos não precisa de mapa político',async()=>{
 const image={...scene,before:1,title:'Água',art:'Gelo, água em copo e evaporação.',action:'paint',goal:{mustShow:'Gelo e água separadamente',leaveBlank:'Gelo e copo',actionForStudent:'Colorir'}}
 const r=await exercise({q:v2('Desenho para pintar os estados físicos da água'),draft:{steps:['Pintar'],panels:[image]},final:[exerciseItem('Pinte o gelo.')]})
 assert.equal(r.res.err,undefined)
 assert.deepEqual(r.events,['plan','image','assemble'])
 assert.equal(r.res.teaching.panels[0].kind,'scene')
})
test('A seleção geográfica exige códigos válidos e grupos sem sobreposição',async()=>{
 const p=admin('AUS','Austrália')
 p.geography.groups=[{label:'A',units:['AU-VIC','AU-ACT']},{label:'B',units:['AU-VIC','AU-NT']}]
 const r=await exercise({q:aus,draft:{...planAU,panels:[p]},final:finalAU})
 assert.deepEqual(r.events,['plan','plan'])
 assert.equal(r.res.err,'mapCoverage')
 assert.equal(r.finish,undefined)
})

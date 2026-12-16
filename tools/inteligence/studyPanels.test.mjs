import assert from 'node:assert/strict'
import {test} from 'node:test'
import {annotate,getSlots} from './themeLayout.js'
import {panelsFor,preparePanels} from './studyPanels.js'
test('Reconhece tipografia e separa o logotipo da imagem didática',()=>{
 const page={header:120,boxes:[{k:'title',x:100,y:20,w:800,h:50}]}
 const frame={x:55,y:180,w:390,h:145}
 annotate(page,{figures:[{x:78,y:15,w:105,h:90},frame],anchors:[[400,36,200,22,'TÍTULO',['Times',13,1,1]]]})
 assert.deepEqual(page.boxes[0].face,['Times',13,1,1,'center',1])
 assert.deepEqual(page.frames,[frame])
 page.boxes.push({x:60,y:205,w:290,h:72,k:'item'})
 assert.deepEqual(getSlots({v:2,pages:[page]}),[])
})
test('Planos de desenho são específicos do pedido atual e respeitam a opção sem imagem',async()=>{
 const sheet={title:'Norte do Brasil',items:[{prompt:'Localize a capital do Amazonas no mapa.'}]}
 const panels=[{title:'Amazonas',kind:'map',nodes:[{label:'Manaus',lat:-3.1,lon:-60,mark:'city'},{label:'Tefé',lat:-3.35,lon:-64.7,mark:'city'}]}]
 const meta={template:'Roma e Grécia Antiga',panels,type:'activity',visual:{v:2,pages:[{w:600,h:840,boxes:[],frames:[{x:45,y:188,w:420,h:142}]}]}}
 assert.deepEqual(panelsFor(meta,sheet),panels)
 assert.deepEqual(panelsFor({...meta,artMode:'no'},sheet),[])
 assert.deepEqual(panelsFor({...meta,type:'key'},sheet),[])
 let draws=0
 const loader=async()=>({drawStudy:p=>{draws++;return p}})
 const a=await preparePanels(meta,sheet,loader)
 assert.equal(a.drawings[0].slot.page,0)
 await preparePanels(meta,sheet,loader)
 assert.equal(draws,1)
 const b=await preparePanels(meta,{...sheet,spec:{paper:{useSource:false}}},loader)
 assert.equal(b.drawings[0].slot,undefined)
})
test('Recupera mapa antigo da Grécia com os dois esquemas sem modificar a conversa',async()=>{
 const sheet={title:'Grécia Antiga',items:[{prompt:'Mapa do mar Egeu. Creta, Atenas e Esparta. Esquema da ágora e esquema comparativo.'}]}
 const meta={type:'activity',fills:['Mapa esquemático','N ↑','Texto sobre a pólis'],visual:{v:2,pages:[{w:595,h:842,boxes:[310,330,350].map(y=>({x:50,w:425,y,h:20,k:'text'})),frames:[{x:50,y:190,w:425,h:112}]}]}}
 const v=await preparePanels(meta,sheet,async()=>({drawStudy:p=>p}))
 assert.deepEqual(v.drawings.map(d=>d.kind),['aegean','scheme','compare'])
 assert.deepEqual(v.fills,['','','Texto sobre a pólis'])
 assert.equal(v.drawings[0].slot.h,160)
 assert.equal(meta.visual.pages[0].frames[0].h,112)
 assert.equal(meta.fills[0],'Mapa esquemático')
})

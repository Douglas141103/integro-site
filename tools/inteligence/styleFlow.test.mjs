import test from 'node:test'
import assert from 'node:assert/strict'
import {fromSource,profileOf,anchorFor,numberLabel,optionLabel} from './styleFlow.js'
import {preparePanels} from './studyPanels.js'
import {patternPaper} from './sheetLayout.js'
import {paginate} from './flowPdf.js'
const page={
 w:596,h:842,metrics:{vertical:[[500,160,942]],solid:[32,121]},data:'old_background',figures:[{x:58,y:178,w:320,h:155}],
 anchors:[[146,140,210,19,'ANTIGO TÍTULO',['Inter-Bold',10,1,0]],[48,314,392,15,'Material sobre Roma',['Inter-Regular',10.5,0,0]],[48,450,348,16,'1) Pergunta antiga',['Inter-Regular',10.5,0,0]],[532,92,400,17,'2) Leia a figura',['Inter-Regular',10.5,0,0]],[532,170,140,15,'a) Alternativa',['Inter-Italic',10,0,1]]]
}
test('O perfil guarda estilos, sem a imagem, os textos ou as posições do corpo',()=>{
 const v=fromSource([page])
 assert.equal(v.v,4)
 assert.equal(v.profile.base[0],'Inter')
 assert.equal(v.profile.base[1],10.5)
 assert.equal(v.profile.subtitle[2],1)
 assert.equal(v.profile.choice[3],1)
 assert.equal(v.columns,2)
 assert.equal(v.profile.separator,true)
 assert.equal(v.total,2)
 assert.equal(v.profile.head,'box')
 assert.doesNotMatch(JSON.stringify(v),/background|figures|Roma|TÍTULO|Pergunta|frames|boxes|anchors|Alternativa/)
 assert.deepEqual(fromSource([{...page,figures:[],data:'other_picture'}]),v)
 assert.equal(numberLabel(12,v.profile.number),'12)')
 assert.equal(optionLabel(2,v.profile.option),'c)')
})
test('As preferências do professor e a etapa prevalecem sobre a quantidade de colunas da referência',()=>{
 const v=fromSource([page])
 assert.equal(patternPaper({},'3º ano',v).columns,1)
 assert.equal(patternPaper({},'3º ano',v).useSource,true)
 assert.equal(patternPaper({},'6º ano',v).columns,2)
 assert.equal(patternPaper({columns:1,adjusted:true},'6º ano',v).columns,1)
})
test('Uma figura pode acompanhar qualquer questão sem lacunas nas antigas posições',async()=>{
 const v={v:2,columns:2,pages:[{w:595,h:842,boxes:[{k:'item',x:48,y:400,w:400,h:50,face:['Times',11,0,0,'left',0]}],frames:[{x:44,y:121,w:400,h:220}]}]}
 const sheet={spec:{paper:{useSource:true}},title:'Brasil',items:[{prompt:'O que é chuva?'},{prompt:'Leia o mapa.'},{prompt:'Observe o esquema.'}]}
 const meta={flow:true,visual:v,type:'activity',panels:[{kind:'map',before:2,nodes:[]},{kind:'scheme',before:3,nodes:[]}]}
 const output=await preparePanels(meta,sheet,async()=>({drawStudy:()=>({data:'new'})}))
 assert.deepEqual(output.drawings.map(d=>d.before),[2,3])
 assert.ok(output.drawings.every(d=>!d.slot))
 assert.equal(profileOf(v).question[0],'Times')
 assert.equal(anchorFor({kind:'map'},sheet),2)
 const blank=await preparePanels({...meta,panels:[]},sheet,()=>assert.fail())
 assert.equal(blank.drawings,undefined)
})
test('Perguntas e figuras se movem juntas entre as colunas, mesmo com uma página inicial curta',()=>{
 const group=(id,h)=>({id,h,rows:[{h:h/2},{h:h/2}]})
 const result=paginate([group('A',240),group('B',230),group('C',330),group('D',250)],275,600,2)
 assert.deepEqual(result.map(page=>page.map(c=>c.map(g=>g.id))),[[['A'],['B']],[['C'],['D']]])
})
test('Um bloco muito longo só é dividido entre linhas completas',()=>{
 const rows=Array.from({length:72},(_,i)=>({h:14,i}))
 const pages=paginate([{h:1008,rows}],310,470,1)
 assert.deepEqual(pages.flat(2).flatMap(g=>g.rows),rows)
 assert.ok(pages.every((p,i)=>p[0].reduce((sum,g)=>sum+g.h,0)<=(i?470:310)))
})

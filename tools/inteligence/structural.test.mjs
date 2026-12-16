import {test} from 'node:test'
import assert from 'node:assert/strict'
import {structuralLayout,activeLayout,auxiliary,intersect} from './structural.js'
import {scanLayout} from './visionLayout.js'
const row=(x,y,s,w=369,h=14)=>[x,y,w,h,s]
const page=(top,anchors,figures=[])=>({w:595,h:842,anchors,nativeText:true,figures,metrics:{vertical:top?[[500,top,960]]:[]}})
function document(){
 const p1=page(150,[row(290,40,'ATIVIDADE DE HISTÓRIA',420,21),row(52,77,'Estudante: ___________'),row(52,108,'Escola: ____________________________'),row(115,165,'TEXTO INICIAL',240),row(52,313,'Parágrafo de introdução'),row(52,331,'ao tema da aula.'),row(533,165,'CIDADES'),row(533,190,'Texto de outra coluna'),row(533,817,'Atividade________'),row(533,850,'1',8),row(541,850,'. Marque a resposta.'),...['a','b','c','d'].map((s,i)=>row(533,868+i*17,s+') Exemplo'))],[{x:55,y:190,w:403,h:112}])
 const p2=page(38,[row(52,45,'2. Explique.'),row(52,68,'______________________'),row(52,110,'3) Escolha'),row(52,214,'4. Compare.'),row(52,312,'5. Marque.'),row(52,410,'6. Observe.'),row(52,571,'a) Descreva a imagem.'),row(52,634,'b) Compare.'),row(52,781,'7. Leia as frases.'),row(532,42,'( ) Continuação'),row(532,113,'8. Observe a tira.'),row(532,413,'A partir da leitura, marque a correta.'),row(532,611,'9. Compare.'),row(532,717,'1',8),row(540,717,'0',8),row(548,717,'. Marque.'),row(532,834,'11. Responda.'),row(783,940,'Equipe',160,9)],[{x:55,y:437,w:402,h:125},{x:532,y:137,w:409,h:253}])
 const p3=page(null,[row(110,53,'Apoio pedagógico para este material'),row(125,110,'Acesse o gabarito pelo QR Code.'),row(70,780,'Direitos reservados')])
 p3.auxiliary=auxiliary(p3)
 return [p1,p2,p3]
}
test('Lê o primeiro item no fim do texto-base, ordena as duas colunas e protege imagens e linhas',()=>{
 const orig=document(),v=structuralLayout(orig)
 assert.equal(v.total,11);assert.equal(v.columns,2)
 assert.equal(v.pages[0].boxes.find(b=>b.k==='item').choice,true)
 assert.ok(v.pages[0].boxes.some(b=>b.k==='school'))
 assert.ok(v.pages[0].boxes.some(b=>b.k==='title'))
 assert.equal(v.pages[1].boxes.filter(b=>b.follow).length,4)
 assert.deepEqual(v.pages.flatMap(p=>p.boxes.filter(b=>b.k==='item').map(b=>b.label)),Array.from({length:11},(_,i)=>'Questão '+(i+1)))
 for(const [i,p] of v.pages.entries())for(const b of p.boxes){
  assert.ok(!orig[i].figures.some(f=>intersect(f,b)))
  assert.ok(!p.boxes.some(other=>other!==b&&intersect(b,other)))
 }
 assert.ok(!v.pages[1].boxes.some(b=>intersect(b,{x:52,y:71,w:340,h:9})))
 assert.equal(v.pages[2].skip,true)
 const {layout,included}=activeLayout(v,orig)
 assert.deepEqual(included,orig.slice(0,2))
 assert.equal(layout.pages.length,2)
 assert.equal(v.pages.length,3)
})
test('Desiste de uma sequência inconsistente e de uma página sem camada de texto',()=>{
 const doc=document()
 doc[1].anchors[0][4]='4. Duplicada'
 assert.equal(structuralLayout(doc),null)
 doc[1].nativeText=false
 assert.equal(structuralLayout(doc),null)
 assert.equal(auxiliary(page(null,[row(50,150,'1. Crie um QR code com uma resposta.') ])),false)
})
test('Detecta colunas sem traço e página simples com numeração',()=>{
 const a=[1,2,3].map(n=>row(67,n*165,n+'. Responda'))
 assert.equal(structuralLayout([page(null,a)]).columns,1)
 const b=[4,5,6].map(n=>row(529,(n-3)*165,n+'. Compare'))
 assert.equal(structuralLayout([page(null,[...a,...b])]).columns,2)
})
test('Imagem escaneada recebe campos pelas linhas inclusive quando a IA agrega uma figura',()=>{
 const fields=[{first:1,last:3,role:'item',label:'Questão'},{first:4,last:4,role:'item',label:'Outra'}]
 const bands=[20,44,144,240].map((y,i)=>({x:52,y,w:420,h:i===1?88:15,art:i===1,column:1}))
 const map=scanLayout([{groups:fields}], [{w:595,h:842}],[bands])
 const boxes=map.pages[0].boxes
 assert.equal(map.total,2)
 assert.equal(boxes.length,3)
 assert.equal(boxes[1].follow,true)
 assert.ok(!boxes.some(b=>intersect(b,bands[1])))
})

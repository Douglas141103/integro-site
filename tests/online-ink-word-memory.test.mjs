import test from 'node:test';
import assert from 'node:assert/strict';
import {InkWordMemory} from '../aulas-online/ink-word-memory.mjs';

const aula=[[6,42],[13,36],[22,33],[26,37],[21,43],[11,46],[8,43],[12,36],
 [28,31],[26,43],[31,50],[37,49],[46,34],[43,44],[45,49],[49,50],[60,34],
 [57,45],[59,50],[64,48],[75,27],[83,9],[82,2],[77,7],[68,26],[65,41],
 [66,48],[72,51],[77,46],[84,38],[94,33],[98,38],[93,44],[83,48],[80,45],
 [83,39],[99,32],[97,44],[103,50],[108,46]];
const acao=[[2,25],[7,17],[14,14],[19,16],[16,21],[8,25],[5,23],[10,17],
 [20,14],[20,24],[24,28],[30,22],[38,15],[42,17],[38,17],[34,20],[34,25],
 [39,29],[45,26],[53,17],[60,15],[63,18],[59,22],[51,25],[49,23],[53,18],
 [65,14],[63,23],[67,29],[73,25],[81,16],[87,17],[89,22],[85,27],[79,27],
 [77,22],[82,18],[90,19],[96,16]];
const cedilha=[[38,29],[41,32],[40,36],[35,38]],til=[[49,9],[53,5],[57,6],[60,8],[63,5]];
const entry=(text,...strokeIndices)=>({text,strokeIndices});
function copy(path,dx=0,dy=0,scale=1){
 return path.map(([x,y])=>[dx+x*scale,dy+y*scale]);
}
test('repete uma palavra inteira confirmada após translação, escala, tremor leve e nova amostragem',()=>{
 const memory=new InkWordMemory(),moved=copy(aula,310,42,1.4);
 memory.learn([aula],[entry('aula',0)]);
 const resampled=moved.flatMap((p,i)=>i===moved.length-1?[p]:
  [p,[(p[0]+moved[i+1][0])/2+.4,(p[1]+moved[i+1][1])/2-.3]]);
 assert.deepEqual(memory.recognize([resampled]),[entry('aula',0)]);
 assert.deepEqual(memory.recognize([moved.slice(0,28)]),[]);
 assert.deepEqual(memory.recognize([moved.slice(0,21).concat(moved.slice(27))]),[]);
 assert.deepEqual(memory.recognize([moved],{barIndices:[0]}),[]);
 assert.deepEqual(memory.recognize([moved,copy(aula,610,42,1.4)]),
  [entry('aula',0),entry('aula',1)]);
 assert.deepEqual(memory.recognize([moved,copy(aula,450,42,1.4)]),[]);
});
test('o til e a cedilha pertencem ao exemplar, inclusive quando são desenhados em outra ordem',()=>{
 const memory=new InkWordMemory(),shape=[acao,cedilha,til];
 memory.learn(shape,[entry('ação',0,1,2)]);
 const moved=p=>copy(p,-24,31,1.2);
 assert.deepEqual(memory.recognize([moved(til),moved(acao),moved(cedilha)]),[entry('ação',0,1,2)]);
 assert.deepEqual(memory.recognize([acao,cedilha]),[]);
 assert.deepEqual(memory.recognize([acao,til]),[]);
 assert.deepEqual(memory.recognize([acao,til,[[42,31],[45,27]]]),[]);
 assert.deepEqual(memory.recognize([acao,til,cedilha,[[24,15],[26,11]]]),[]);
 const unidentified=new InkWordMemory();
 unidentified.learn(shape,[entry('acao',0)]);
 assert.deepEqual(unidentified.recognize([acao]),[]);
});
test('rejeita grupos inválidos, hipóteses conflitantes e palavras semelhantes a traçados já confirmados',()=>{
 const memory=new InkWordMemory(),path=[aula];
 memory.learn(path,[entry('aula',0,0)]);memory.learn(path,[entry('aula',1)]);
 memory.learn(path,[entry('2',0)]);memory.learn(path,[entry('a.',0)]);
 assert.deepEqual(memory.recognize(path),[]);
 memory.learn(path,[entry('aula',0)]);
 memory.learn(path,[entry('aulo',0)]);
 assert.deepEqual(memory.recognize(path),[]);
 memory.clear();assert.deepEqual(memory.recognize(path),[]);
 const also=new InkWordMemory();
 also.learn([aula,copy(aula,300)],[entry('aula',0),entry('aulo',0,1)]);
 assert.deepEqual(also.recognize(path),[]);
});
test('o vocabulário é limitado à sala e os exemplares mais antigos expiram',()=>{
 const memory=new InkWordMemory();
 const stretched=Array.from({length:25},(_,i)=>aula.map(([x,y])=>[(1+i*.14)*x,y]));
 for(const path of stretched)memory.learn([path],[entry('aula',0)]);
 assert.deepEqual(memory.recognize([stretched.at(-1)]),[entry('aula',0)]);
 assert.deepEqual(memory.recognize([stretched[0]]),[]);
 assert.deepEqual(new InkWordMemory().recognize([stretched.at(-1)]),[]);
});
test('a região cursiva confirmada é reutilizada pela forma, sem transcrição ou identidade sugerida',()=>{
 const memory=new InkWordMemory(),shape=[acao,cedilha,til],region={strokeIndices:[0,1,2]};
 // Even a legacy or decorated response must not import text into visual memory.
 memory.learnRegions(shape,[{...region,get text(){throw Error('Não deve ler um rótulo.');}}]);
 const moved=p=>copy(p,245,80,1.3);
 assert.deepEqual(memory.recognizeRegions([moved(til),moved(acao),moved(cedilha)]),[region]);
 assert.deepEqual(memory.recognize(shape),[]);
 assert.deepEqual(memory.recognizeRegions([acao,cedilha]),[]);
 assert.deepEqual(memory.recognizeRegions([acao,til,cedilha,[[26,10],[24,14]]]),[]);
 assert.deepEqual(memory.recognizeRegions(shape,{barIndices:[1]}),[]);
 memory.clear();assert.deepEqual(memory.recognizeRegions(shape),[]);
 memory.learn(shape,[entry('ação',0,1,2)]);
 assert.deepEqual(memory.recognizeRegions(shape),[]);
 assert.deepEqual(memory.recognize(shape),[entry('ação',0,1,2)]);
});
test('regiões sobrepostas, incompletas, fora dos limites ou de outra sala não são reaplicadas',()=>{
 const memory=new InkWordMemory(),shape=[acao,cedilha,til];
 memory.learnRegions(shape,[{strokeIndices:[0,1,1,2]}]);
 memory.learnRegions(shape,[{strokeIndices:[0,1,2]},{strokeIndices:[2]}]);
 memory.learnRegions(shape,[{strokeIndices:[0,1,9]}]);memory.learnRegions(shape,[{strokeIndices:[0]}]);
 assert.deepEqual(memory.recognizeRegions(shape),[]);
 const all=Array.from({length:25},(_,i)=>aula.map(([x,y])=>[(1+i*.14)*x,y]));
 for(const stroke of all)memory.learnRegions([stroke],[{strokeIndices:[0]}]);
 assert.deepEqual(memory.recognizeRegions([all[0]]),[]);
 assert.deepEqual(memory.recognizeRegions([all.at(-1)]),[{strokeIndices:[0]}]);
 assert.deepEqual(new InkWordMemory().recognizeRegions([all.at(-1)]),[]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {recognizeInk,validateInkPayload} from '../supabase/functions/online-ink-recognize/recognizer.mjs';

const two=[[35,73],[43,46],[60,43],[80,58],[86,92],[69,124],[37,157],[33,180],[55,192],[88,191],[100,180]];
const three=[[518,83],[535,87],[542,102],[527,121],[510,133],[532,128],[545,146],[543,161],[530,176],[508,178],[498,171]];
const four=[[522,218],[511,245],[536,254],[556,248],[554,278]];
const moved=(path,x,y,scale=1)=>path.map(([a,b])=>[Math.round(a*scale+x),Math.round(b*scale+y)]);
const expression=[
 two,moved(two,145,0),[[148,212],[282,209]],moved(two,162,221,.5),
 [[315,190],[347,188]],[[332,169],[330,209]],three,[[481,193],[568,195]],four,
 [[595,171],[649,173]],[[596,198],[648,198]],moved(three,286,-10),[[874,69],[852,65],[854,81],[880,90],[890,105],[884,123],[858,125]]
];
const hint=(text,...strokeIndices)=>({text,strokeIndices,certainty:'clear'});
function run(strokes,characters,inspect){
 return recognizeInk({mode:'handwriting',strokes},{apiKey:'test',fetchImpl:async(url,init)=>{
  const body=JSON.parse(init.body);inspect?.(body);
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({characters})}}]});
 }});
}
test('a fórmula conserva cada dígito em seus IDs, inclusive dígitos repetidos e um resultado escrito incorretamente',async()=>{
 const ids=[0,1,3,6,8,11,12],symbols=['2','2','2','3','4','3','5'];
 const expected=ids.map((id,i)=>({text:symbols[i],strokeIndices:[id]}));
 const r=await run(expression,[...expected.map(g=>({...g,certainty:'clear'})),hint('t',4,5),hint('I',9),hint('I',10)],body=>{
  assert.equal(body.model,'gpt-6-luna');assert.equal(body.reasoning_effort,'none');assert.equal(body.store,false);assert.equal(body.response_format.json_schema.name,'ink_handwriting');
  assert(body.response_format.json_schema.strict);assert.match(body.messages[0].content,/Nunca resolva/);
  const parts=body.messages[1].content;
  const pictures=parts.filter(p=>p.type==='image_url');assert.equal(pictures.length,2);
  for(const picture of pictures)assert(picture.image_url.url.startsWith('data:image/png;base64,iVBORw'));
  assert(parts.some(p=>p.type==='text'&&p.text.includes('ID,esquerda,topo,direita,base')));
 });
 assert.deepEqual(r.characters,expected);
});
test('letras ligadas permanecem na mesma palavra com acentos, pingo e os índices originais',async()=>{
 const word=[[[51,180],[55,162],[68,154],[62,171],[57,179],[69,171],[84,149],[82,175],[90,176],[105,153],[103,177],[124,143],[139,149],[132,165],[125,170],[129,160],[145,173],[156,170],[170,150],[184,151],[183,165],[172,176],[163,169],[170,153],[183,159],[193,157]],[[106,134]],[[117,131],[124,127],[133,130],[139,125]]];
 const r=await run(word,[hint('avia\u0303o',2,0,1)]);
 assert.deepEqual(r.characters,[{text:'avião',strokeIndices:[0,1,2]}]);
});
test('uma fração evidente ainda recebe a leitura dos algarismos ao selecionar caligrafia',async()=>{
 const strokes=[moved(three,-465,-70),[[17,130],[124,130]],moved(four,-468,-63)];
 const result=await run(strokes,[hint('3',0),hint('4',2),hint('I',1)]);
 assert.equal(result.kind,'fraction');assert.equal(result.barIndex,1);
 assert.deepEqual(result.characters,[{text:'3',strokeIndices:[0]},{text:'4',strokeIndices:[2]}]);
});
test('índices conflitantes, operadores, baixa confiança e palavras inventadas sem traços suficientes são descartados',async()=>{
 const wrong=[hint('2',0),hint('9',0),{...hint('5',1),certainty:'uncertain'},hint('29',1,3),hint('2',-1),
  hint('<2>',3),hint('a l ó',6),hint('Q'.repeat(33),8),hint('5',99),hint('5',12,12),hint('t',4,5),hint('5',11)];
 const result=await run(expression,wrong);
 assert.deepEqual(result.characters,[{text:'5',strokeIndices:[11]}]);
 const refusal=await recognizeInk({mode:'handwriting',strokes:[two]},{apiKey:'test',fetchImpl:async()=>Response.json({choices:[{finish_reason:'stop',message:{refusal:'ambiguous'}}]})});
 assert.deepEqual(refusal.characters,[]);
 const closed=[[[30,30],[40,20],[52,30],[56,47],[49,57],[35,58],[26,46],[30,30]]];
 assert.deepEqual((await run(closed,[hint('0',0)])).characters,[]);
 const withTail=[closed[0].concat([[43,36],[65,27]])];
 assert.deepEqual((await run(withTail,[hint('o',0)])).characters,[{text:'o',strokeIndices:[0]}]);
});
test('o número, distância, dimensão e modo dos traços são limitados antes de reconhecer',async()=>{
 assert.throws(()=>validateInkPayload({strokes:[two],mode:'translate'}),{status:400});
 assert.throws(()=>validateInkPayload({strokes:[two],mode:'handwriting',extra:true}),{status:400});
 assert.throws(()=>validateInkPayload({strokes:Array(97).fill(two),mode:'handwriting'}),{status:413});
 const disconnected=await run([two,moved(three,300,0)],[hint('de',0,1)]);assert.deepEqual(disconnected.characters,[]);
 const raised=[[[15,120],[36,60],[50,140],[60,138]],[[64,74],[74,60],[87,87],[98,65]]];
 assert.deepEqual((await run(raised,[hint('an',0,1)])).characters,[]);
 const plus={mode:'handwriting',strokes:[[[30,80],[130,80]],[[80,30],[80,130]]]};
 assert.deepEqual(await recognizeInk(plus,{fetchImpl:()=>assert.fail('operador consultou a IA')}),{kind:'ink',shape:null,barIndex:null,plusPairs:[[0,1]],characters:[]});
});

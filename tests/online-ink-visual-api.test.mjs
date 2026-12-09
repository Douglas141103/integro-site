import test from 'node:test';
import assert from 'node:assert/strict';
import {recognizeInk} from '../supabase/functions/online-ink-recognize/recognizer.mjs';

const oval=Array.from({length:29},(_,i)=>[Math.round(94+36*Math.cos(i*Math.PI/14)),Math.round(103+26*Math.sin(i*Math.PI/14))]);
// Spatial fixture: isolated oval, joined writing, comma, two date-like slash marks
// and two bodies whose interiors overlap. Their identities are intentionally unspecified.
const word=[[250,54],[253,29],[259,23],[258,48],[269,28],[275,21],[272,47],[283,30],
 [292,24],[288,43],[294,52],[301,48],[310,37],[313,28],[309,25],[301,32],[306,46],
 [317,51],[330,34],[337,21],[332,48],[345,29],[354,24],[350,45],[363,48],
 [375,25],[370,51],[383,41],[388,27],[388,44],[399,48],[408,33],[411,24],
 [416,39],[425,50],[418,54],[409,49],[429,41]];
const comma=[[450,48],[449,54],[446,60],[439,65]];
const slash=[[550,62],[557,46],[569,33],[576,20]];
const digit=[[625,29],[631,24],[646,22],[658,26],[654,36],[632,55],[620,64],[661,63]];
const shifted=(s,x,y)=>s.map(([a,b])=>[a+x,b+y]);
const right=[[719,35],[730,23],[742,21],[749,29],[746,41],[737,47],[724,49],[721,44],[724,36],[733,33],[745,36],[755,42],[756,59]];
const dateInk=[oval,word,comma,slash,digit,shifted(slash,130,0),right,shifted(digit,104,1)];
const region=(role,indices,glyph=null)=>({role,strokeIndices:indices,glyph});
async function check(strokes,regions,inspect=()=>{}){
 let calls=0;
 const result=await recognizeInk({strokes,mode:'visual-ink'},{apiKey:'fixture',fetchImpl:async(url,init)=>{
  calls++;inspect(JSON.parse(init.body));
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({regions})}}]});
 }});
 return {result,calls};
}
test('avalia contornos, preserva palavra, vírgula, oval e barras; rejeita os dois corpos sobrepostos',async()=>{
 const {result,calls}=await check(dateInk,[
  region('glyph',[0],'0'),region('cursive',[1]),region('glyph',[2],'1'),region('glyph',[3],'1'),
  region('glyph',[4],'2'),region('glyph',[5],'I'),region('glyph',[6],'9'),region('glyph',[7],'2')
 ],body=>{
  assert.equal(body.response_format.json_schema.name,'ink_visual_regions');assert.equal(body.store,false);
  assert.match(body.messages[0].content,/role=word/u);
  assert(body.messages[1].content.some(part=>part.type==='text'&&part.text.includes('proporções relativas')));
 });
 assert.equal(calls,1);assert.equal(result.kind,'ink');
 assert.deepEqual(result.characters,[{text:'2',strokeIndices:[4]}]);
 assert.deepEqual(result.cursiveGroups,[{strokeIndices:[1]}]);
 assert.deepEqual(result.keepStrokeIndices,[0,1,2,3,5,6,7]);
});
test('uma palavra escrita com hastes e barras de letra de forma pode receber caligrafia',async()=>{
 const eu=[[[1,1],[1,51]],[[1,1],[24,1]],[[1,25],[19,25]],[[1,51],[24,51]],
  [[35,1],[35,51]],[[35,51],[59,51]],[[59,51],[59,1]]];
 const {result,calls}=await check(eu,[region('word',[0,1,2,3,4,5,6],'EU')]);
 assert.equal(calls,1);assert.equal(result.cursiveGroups[0]?.reading,'EU');
});
test('a API pode ler a palavra de forma inteira sem reconstruir IDs',async()=>{
 const strokes=[[[301,151],[301,211]],[[301,151],[329,151]],[[301,181],[324,181]],[[301,211],[329,211]],
  [[343,151],[343,211]],[[343,211],[372,211]],[[372,211],[372,151]]];
 const result=await recognizeInk({mode:'visual-ink',strokes},{apiKey:'fixture',fetchImpl:async(url,init)=>{
  const request=JSON.parse(init.body);
  assert(request.response_format.json_schema.schema.required.includes('wholeWord'));
  assert.equal(request.messages[1].content.filter(p=>p.type==='image_url').length,1);
  assert(request.messages[1].content.some(p=>p.text?.includes('2 letras de forma separadas')));
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({wholeWord:'EU',regions:[]})}}]});
 }});
 assert.deepEqual(result.cursiveGroups,[{reading:'EU',strokeIndices:[0,1,2,3,4,5,6]}]);
});
test('leitura inequívoca de uma palavra sai como caligrafia, com IDs isolados da data',async()=>{
 const {result}=await check(dateInk,[region('word',[1],'Manaus'),region('preserve',[3])]);
 assert.deepEqual(result.cursiveGroups,[{reading:'Manaus',strokeIndices:[1]}]);
 assert(!result.keepStrokeIndices.includes(1));assert(result.keepStrokeIndices.includes(3));
 for(const bad of [region('word',[1,3],'Manaus'),region('word',[1],'09/12'),region('word',[0],'ola')]){
  assert.deepEqual((await check(dateInk,[bad])).result.cursiveGroups,[]);
 }
});
test('a hipótese de cidade ou data inteiras não pode substituir a tinta original',async()=>{
 const guesses=[region('glyph',[1],'Manaus'),region('glyph',[2,3,4,5,6,7],'09/12/26')];
 const {result}=await check(dateInk,guesses);
 assert.deepEqual(result.characters,[]);assert.deepEqual(result.cursiveGroups,[]);assert.equal(result.keepStrokeIndices.length,dateInk.length);
 const conflict=await check(dateInk,[region('cursive',[1]),region('glyph',[1],'M'),region('cursive',[6,7])]);
 assert.deepEqual(conflict.result.cursiveGroups,[]);assert.deepEqual(conflict.result.characters,[]);
});
test('palavra com diacrítico continua uma unidade sem transcrição; uma vírgula vizinha nunca vira parte dela',async()=>{
 const accent=[[330,10],[334,8],[338,9],[343,6]];
 const paths=[word,accent,comma];
 const r=await check(paths,[region('cursive',[1,0])]);
 assert.deepEqual(r.result.cursiveGroups,[{strokeIndices:[0,1]}]);
 assert.deepEqual(r.result.keepStrokeIndices,[0,1,2]);
 assert.deepEqual((await check(paths,[region('cursive',[0,2])])).result.cursiveGroups,[]);
});
test('ovais e riscos isolados mantêm o caminho sem chamada ao provedor',async()=>{
 const {result,calls}=await check([oval,slash],[]);
 assert.equal(calls,0);assert.deepEqual(result.keepStrokeIndices,[0,1]);assert.deepEqual(result.characters,[]);
});
test('regiões sobrepostas, identidades conflitantes, e índices inválidos não geram glifos ou cursiva',async()=>{
 const cases=[
  [region('glyph',[4],'2'),region('preserve',[4])],
  [region('glyph',[4,3],'2')],
  [region('cursive',[7,99])],
  [region('glyph',[1],'M')],
  [region('glyph',[4],'1')],
  [region('glyph',[4,4],'2')]
 ];
 for(const rs of cases){
  const {result}=await check(dateInk,rs);
  assert.deepEqual(result.characters,[]);assert.deepEqual(result.cursiveGroups,[]);assert.equal(result.keepStrokeIndices.length,dateInk.length);
 }
});
test('a fração mantém sua barra e a recusa do modelo ainda conserva todos os traços',async()=>{
 const numerator=shifted(digit,-475,10),denominator=shifted(digit,-478,115);
 const paths=[numerator,[[131,103],[211,103]],denominator];
 const r=await check(paths,[region('glyph',[0],'2'),region('glyph',[1],'I'),region('glyph',[2],'2')]);
 assert.equal(r.result.kind,'fraction');assert.equal(r.result.barIndex,1);
 assert.deepEqual(r.result.characters,[{text:'2',strokeIndices:[0]},{text:'2',strokeIndices:[2]}]);
 assert.deepEqual(r.result.keepStrokeIndices,[1]);
 const refusal=await recognizeInk({mode:'visual-ink',strokes:dateInk},{apiKey:'test',fetchImpl:async()=>Response.json({
  choices:[{finish_reason:'stop',message:{refusal:'ambiguous'}}]
 })});
 assert.deepEqual(refusal.characters,[]);assert.deepEqual(refusal.cursiveGroups,[]);assert.equal(refusal.keepStrokeIndices.length,dateInk.length);
});

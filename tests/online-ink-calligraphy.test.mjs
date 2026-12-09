import test from 'node:test';
import assert from 'node:assert/strict';
import {renderHandwriting} from '../aulas-online/ink-calligraphy.mjs';

const sketch=[[[17,29],[53,16],[86,47],[21,88],[71,83]]];
function box(ink){
 const xs=ink.flat().map(p=>p[0]),ys=ink.flat().map(p=>p[1]);
 return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
}
function nearlyEqualPoint(a,b){return a.every((v,i)=>Math.abs(v-b[i])<1e-7);}

test('all ten digit models are distinct pen paths, finite and drawn in the original rectangle',()=>{
 const original=structuredClone(sketch),shapes=new Set();
 for(const digit of '0123456789'){
  const ink=renderHandwriting(digit,sketch);
  assert.notStrictEqual(ink,sketch);
  assert(ink.every(line=>line.length>=2&&line.every(pt=>pt.length===2&&pt.every(Number.isFinite))));
  assert(nearlyEqualPoint(box(ink),box(sketch)),digit);
  shapes.add(JSON.stringify(ink));
 }
 assert.equal(shapes.size,10);assert.deepEqual(sketch,original);
 const [eight]=renderHandwriting('8',sketch);
 assert(nearlyEqualPoint(eight[0],eight.at(-1)));
 const crossing=eight.findIndex((p,i)=>i>0&&i<eight.length-1&&nearlyEqualPoint(p,eight[0]));
 assert(crossing>0);
 assert(eight.slice(0,crossing+1).every(p=>p[1]<=eight[0][1]+1e-8));
 assert(eight.slice(crossing).every(p=>p[1]>=eight[0][1]-1e-8));
 const [two]=renderHandwriting('2',sketch);
 assert(two.at(-1)[0]>two[0][0]&&two.at(-1)[1]>two[0][1]);
});

test('digits in 35 stay separate and a group can be placed above or below a fraction bar',()=>{
 const group=[[[501,86],[625,107],[591,128]]],pair=renderHandwriting('35',group);
 assert.equal(pair.length,2);assert(box([pair[0]])[2]<box([pair[1]])[0]);
 for(const dy of [-105,180]){
  const translated=group.map(path=>path.map(([x,y])=>[x-90,y+dy]));
  const moved=renderHandwriting('35',translated);
  pair.forEach((path,p)=>path.forEach(([x,y],i)=>assert(nearlyEqualPoint(moved[p][i],[x-90,y+dy]))));
 }
});

test('letters join across the word while spaces, dots and accents retain pen lifts',()=>{
 for(const text of ['casa','Douglas','quadro','aluno','mãe','ação','açaí','órgão','avó','AVÔ','À','Ú','ü','Ação','EDUCAÇÃO']){
  const group=renderHandwriting(text,sketch);
  assert.notStrictEqual(group,sketch,text);
  assert(nearlyEqualPoint(box(group),box(sketch)),text);
 }
 assert.equal(renderHandwriting('casa',sketch).length,1);
 assert.equal(renderHandwriting('casa casa',sketch).length,2);
 const [letter,tilde,cedilla]=renderHandwriting('ãç',sketch);
 assert(box([tilde])[3]<box([letter])[1]);
 assert(box([cedilla])[3]>box([letter])[3]);
 assert.equal(renderHandwriting('í',sketch).length,2);
 assert.deepEqual(renderHandwriting('ac\u0327a\u0303o',sketch),renderHandwriting('ação',sketch));
});

test('every upper- and lower-case glyph can be redrawn independently and as a word',()=>{
 for(const glyph of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'){
  for(const word of [glyph,glyph+'aluno']){
   const ink=renderHandwriting(word,sketch);
   assert.notStrictEqual(ink,sketch,word);
   assert(ink.flat().every(p=>p.every(Number.isFinite)),word);
   assert(nearlyEqualPoint(box(ink),box(sketch)),word);
  }
 }
});

test('unknown characters and unusable source boxes preserve the original paths',()=>{
 for(const label of ['','  ','©','3/4','a?','x²','😀','a'.repeat(49)]){
  assert.strictEqual(renderHandwriting(label,sketch),sketch);
 }
 assert.strictEqual(renderHandwriting('b',sketch,{style:'number'}),sketch);
 for(const invalid of [[],[[]],[[[5,8],[5,7]]],[[[0,10],[20,10]]],[[[0,NaN],[5,15]]]]){
  assert.strictEqual(renderHandwriting('2',invalid),invalid);
 }
});

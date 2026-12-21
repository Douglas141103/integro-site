import assert from 'node:assert/strict';
import test from 'node:test';
import {ClassroomCollaboration} from '../aulas-online/collaboration.mjs';
import {JSDOM} from 'jsdom';
import {mountCardEditor} from '../aulas-online/board-card-editor.mjs';

const main={id:'pc',name:'Professor',isTeacher:true},second={id:'phone',name:'Professor',isTeacher:true},student={id:'p',name:'Aluno',isTeacher:false};
const question={kind:'question',title:'Soma',lead:'Quanto é 2 + 2?',steps:['Some as duas parcelas.'],answer:'4 unidades'};
const item=text=>({type:'text',color:'#183f36',text,position:[.5,.5]});
const paper={dataUrl:'data:image/jpeg;base64,/9j/2Q==',width:8,height:9};
const page=index=>({type:'sheet',index});
function session(){
 const nodes=new Map(),queue=[];
 function add(self){
  const v=new ClassroomCollaboration({self,coordinatorId:main.id,
   send:(to,packet)=>{queue.push([self,to,structuredClone(packet)]);return true;},
   peers:()=>[...nodes.values()].map(m=>m.self).filter(p=>p.id!==self.id)});
  nodes.set(self.id,v);if(self!==main)v.open(main);return v;
 }
 function flush(){
  let limit=2000;
  while(queue.length){assert.ok(limit-->0);const [from,to,packet]=queue.shift();nodes.get(to)?.receive(from,packet);}
 }
 return {nodes,add,flush,queue};
}
test('new sheet isolates paper, undo, math, cards and clear while chat and permission remain shared',()=>{
 const s=session(),a=s.add(main),b=s.add(student);s.flush();
 const math={type:'math',kind:'number-line',min:-4,max:7,divisions:11,position:[.4,.2],color:'#183f36',marker:null};
 a.submit({type:'permission',allowed:true});a.submit({type:'chat',text:'Oi'});
 a.paper.replace(paper);a.submit(math);a.submit({...item('Exemplo'),card:question});
 const key=a.state.board.at(-1);a.submit({type:'card-change',target:key.id,base:key.revision,op:'delete'});
 s.flush();b.submit(page(2));s.flush();assert.equal(a.sheet,1);
 a.submit(page(2));s.flush();
 for(const m of [a,b]){
  assert.equal(m.sheet,2);assert.equal(m.sheetCount,2);assert.equal(m.paper.value,null);
  assert.equal(m.state.board.length,0);assert.equal(m.state.chat.length,1);assert.ok(m.state.allowed);
  assert.equal(m.cardHistory.length,0);
 }
 b.submit(item('Aluno'));s.flush();assert.equal(a.state.board[0].author,'p');
 a.submit({type:'clear'});s.flush();a.submit(page(1));s.flush();
 assert.equal(a.cardHistory.length,1);
 for(const m of [a,b]){assert.deepEqual(m.paper.value,paper);assert.deepEqual(m.state.board.map(e=>e.action),[math]);}
 a.submit({type:'undo'});s.flush();assert.deepEqual(b.state.board.at(-1).action.card,question);
 a.submit(page(2));s.flush();assert.equal(b.state.board.length,0);
 a.submit(page(1));s.flush();assert.equal(b.state.board.length,2);
 assert.equal(a.submit(page(4)),false);
});
test('late teacher receives backups, can switch sheets, and can take over without losing older sheets',()=>{
 const s=session(),a=s.add(main);
 a.paper.replace(paper);a.submit(item('um'));a.submit(page(2));a.submit(item('dois'));a.submit(page(3));a.submit(item('três'));
 const c=s.add(second),b=s.add(student);s.flush();
 assert.equal(c.sheets.size,2);assert.equal(b.sheets.size,0);assert.equal(b.sheet,3);
 assert.deepEqual(c.sheetAt(1).paper,paper);assert.equal(c.sheetAt(2).board[0].action.text,'dois');
 c.submit(page(2));s.flush();assert.equal(a.sheet,2);assert.equal(b.state.board[0].action.text,'dois');
 s.nodes.delete(main.id);c.closed(main);b.closed(main);c.setCoordinator(second.id);b.setCoordinator(second.id);s.flush();
 for(const [i,text] of [[1,'um'],[3,'três'],[2,'dois']]){
  c.submit(page(i));s.flush();assert.equal(b.state.board[0].action.text,text);
 }
});
test('delayed strokes, clear, paper and navigation cannot change another page',()=>{
 const s=session(),a=s.add(main),c=s.add(second),b=s.add(student);s.flush();
 a.submit({type:'permission',allowed:true});s.flush();b.submit(item('rascunho'));c.submit({type:'clear'});c.paper.replace(paper);c.submit(page(2));
 a.submit(page(2));a.submit(item('novo'));s.flush();
 assert.equal(a.sheetCount,2);assert.equal(a.sheet,2);assert.equal(a.paper.value,null);
 assert.deepEqual(a.state.board.map(v=>v.action.text),['novo']);assert.deepEqual(c.state.board,a.state.board);
 assert.equal(b.state.board.length,1);
});
test('teacher checks and edits generated content, shares an exercise without the answer and reuses the solution',async()=>{
 const dom=new JSDOM('<section><div class="board-toolbar"><select id="board-tool"><option value="pen">Caneta</option></select><select id="board-color"><option>#183f36</option></select></div></section>');
 const root=dom.window.document.querySelector('section'),tool=root.querySelector('#board-tool'),sent=[],requests=[];
 dom.window.HTMLCanvasElement.prototype.getContext=()=>({fillRect(){}});
 const controls=mountCardEditor(root,{tool,generate:async req=>{requests.push(req);return {...question,kind:req.kind};},
  publish:a=>{sent.push(structuredClone(a));return true;},ready:()=>true,drawMode(){}});
 const get=k=>root.querySelector('[data-'+k+']');
 const edit=(el,value,type='input')=>{el.value=value;el.dispatchEvent(new dom.window.Event(type,{bubbles:true}));};
 const generate=async kind=>{
  edit(tool,'ai-'+kind,'change');edit(get('prompt'),'2 + 2');get('generate').click();await new Promise(r=>setImmediate(r));
 };
 try{
  edit(get('level'),'7º ano','change');await generate('question');
  assert.equal(sent.length,0);assert.match(requests[0].prompt,/7º ano/);
  const answer=root.querySelector('[data-review-field=answer]');
  edit(answer,'');assert.equal(get('center').disabled,true);edit(answer,'Quatro unidades');
  get('center').click();assert.equal(sent.length,1);assert.ok(!JSON.stringify(sent[0]).includes('Quatro'));
  assert.equal(sent[0].card.lead,question.lead);assert.deepEqual(sent[0].card.steps,[]);
  edit(tool,'pen','change');edit(tool,'ai-question','change');
  edit(get('scope'),'all','change');get('center').click();
  assert.equal(sent[1].card.answer,'Quatro unidades');assert.equal(requests.length,1);
  await generate('summary');assert.equal(get('format').hidden,true);assert.match(requests[1].prompt,/cotidiano/);
  await generate('equation');assert.match(requests[2].prompt,/expressão original/);assert.equal(get('scope').value,'problem');
 }finally{controls.dispose();dom.window.close();}
});

test('review checks simple linear answers independently and flags repeated or unreadable content',async()=>{
 const {linearCheck,reviewNotes}=await import('../aulas-online/board-card-editor.mjs');
 assert.equal(linearCheck('2x + 4 = 10','x = 3. Conferindo, 2 × 3 + 4 = 10.'),true);
 assert.equal(linearCheck('2x + 4 = 10','x = 7'),false);
 assert.equal(linearCheck('−x − 2 = 4','x = -6'),true);
 assert.equal(linearCheck('3x = -2','x = -2/3'),true);
 assert.equal(linearCheck('2x = -1','x = -0,5'),true);
 for(const answer of ['x = 2/0','x = 2.5','x = 1 ou x = 2','x ≈ 2','x=2²','x=2+1'])assert.equal(linearCheck('x=2',answer),null);
 assert.equal(linearCheck('x² = 4','x = 2'),null);
 assert.match(reviewNotes({...question,kind:'equation',lead:'3x + 1 = 7',answer:'x = 4'}),/não satisfaz/);
 assert.match(reviewNotes({...question,kind:'summary',steps:['A água evapora.','A água evapora.']}),/repetidos/);
 assert.match(reviewNotes({...question,lead:'Foto ilegível'}),/foto mais nítida/);
});

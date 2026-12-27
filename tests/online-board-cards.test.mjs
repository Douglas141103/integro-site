import assert from 'node:assert/strict';
import test from 'node:test';
import {createInkHandler} from '../supabase/functions/online-ink-recognize/handler.mjs';
import {generateCard,cardInput} from '../supabase/functions/online-ink-recognize/board-card.mjs';
import {ClassroomCollaboration} from '../aulas-online/collaboration.mjs';
import {validCard} from '../aulas-online/board-card.mjs';

const ids=Object.fromEntries(['lesson_id','member_id','client_id','request_id'].map((k,i)=>[k,'00000000-0000-4000-8000-00000000000'+i]));
const card={kind:'equation',title:'Equação do primeiro grau',lead:'2(x + 3) = 14',steps:['Divida os dois membros por 2: x + 3 = 7.','Subtraia 3 dos dois membros: x = 4.'],answer:'x = 4. Conferência: 2(4 + 3) = 14.'};
test('the teacher reservation runs before generation and no room identifiers reach the model',async()=>{
  let reservation='denied',calls=0;
  const handler=createInkHandler({env:()=> 'test',fetcher:async url=>Response.json(url.endsWith('/user')?{id:ids.member_id}:reservation),
    generate:async input=>{assert.deepEqual(input,{kind:'equation',prompt:'2(x+3)=14'});calls++;return card;}});
  const req=body=>new Request('https://local/functions/v1/online-ink-recognize?task=board-card',{method:'POST',headers:{Authorization:'Bearer test','Content-Type':'application/json'},body:JSON.stringify({...ids,...body})});
  const payload={kind:'equation',prompt:'2(x+3)=14'};
  assert.equal((await handler(req(payload))).status,403);assert.equal(calls,0);
  assert.equal((await handler(req({kind:'summary',prompt:''}))).status,400);
  reservation='user_limit:12';assert.equal((await handler(req(payload))).status,429);assert.equal(calls,0);
  reservation='reserved';assert.deepEqual(await (await handler(req(payload))).json(),card);assert.equal(calls,1);
});
test('the three AI tasks send their own instructions, accept only supported image inputs and reject incomplete output',async()=>{
  const data='data:image/jpeg;base64,/9j/AAAA';
  for(const kind of ['equation','summary','question']){
    const input=cardInput({kind,prompt:'Conteúdo',...(kind==='summary'?{}:{image:data})});
    assert.ok(input);
    const result=await generateCard(input,{apiKey:'test',signal:new AbortController().signal,fetchImpl:async(url,opts)=>{
      const body=JSON.parse(opts.body);assert.equal(body.model,'gpt-6-luna');assert.equal(body.reasoning_effort,'none');assert.equal(body.store,false);assert.equal(body.messages[1].content.length,kind==='summary'?1:2);
      const {kind:ignored,...content}=card;
      return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(content)}}]});
    }});
    assert.equal(result.kind,kind);assert.ok(validCard(result));
  }
  assert.equal(cardInput({kind:'summary',prompt:'Assunto',image:data}),null);
  assert.equal(cardInput({kind:'question',prompt:'',image:'https://example.com/image'}),null);
  await assert.rejects(generateCard({kind:'equation',prompt:'x=2'},{apiKey:'test',signal:new AbortController().signal,fetchImpl:async()=>Response.json({choices:[{finish_reason:'length'}]})}));
});
test('a box is one teacher-owned entry, syncs to a late arrival and disappears on undo',()=>{
  const teacher={id:'p',isTeacher:true},student={id:'s',isTeacher:false};
  const action={type:'text',text:card.title,color:'#183f36',position:[.5,.5],card,centered:true};
  const teacherBoard=new ClassroomCollaboration({self:teacher,peers:()=>[student],send:(_,msg)=>{studentBoard.receive(teacher,msg);return true;}});
  const studentBoard=new ClassroomCollaboration({self:student,coordinatorId:'p',peers:()=>[teacher],send:(_,msg)=>{teacherBoard.receive(student,msg);return true;}});
  try{
    teacherBoard.submit({type:'permission',allowed:true});
    assert.equal(teacherBoard.accept(student,{id:'forged',action}),false);
    assert.equal(teacherBoard.submit(action),true);teacherBoard.sendSnapshot('s');
    assert.deepEqual(studentBoard.state.board[0].action.card,card);assert.equal(studentBoard.state.board[0].action.centered,true);
    teacherBoard.submit({type:'undo'});assert.equal(studentBoard.state.board.length,0);
  }finally{teacherBoard.clearSnapshotTimers();studentBoard.clearSnapshotTimers();}
});

test('targeted edits survive snapshots, restore stacking order, and reject stale or pupil changes',()=>{
  const teacher={id:'p',isTeacher:true},student={id:'s',isTeacher:false};
  let connected=false;
  const main=new ClassroomCollaboration({self:teacher,peers:()=>connected?[student]:[],send:(_,msg)=>{copy.receive(teacher,msg);return true;}});
  const copy=new ClassroomCollaboration({self:student,coordinatorId:'p',peers:()=>[teacher],send:(_,msg)=>{main.receive(student,msg);return true;}});
  const shape={type:'text',text:card.title,color:'#183f36',position:[.2,.2],card};
  const board=()=>main.state.board;
  const edit=(base,op,extra={})=>({type:'card-change',op,target:id,base,...extra});
  main.submit(shape);const id=board()[0].id,created=board()[0].revision;
  main.submit({...shape,position:[.5,.5]});main.submit({type:'permission',allowed:true});
  try{
    assert(!main.accept(student,{id:'fake',action:edit(created,'delete')}));
    assert(main.submit(edit(created,'resize',{scale:1.25})));
    assert(!main.submit(edit(created,'resize',{scale:1.5})));
    assert(main.submit(edit(board()[0].editedRevision,'move',{position:[.3,.4]})));
    connected=true;copy.askForSync();assert.deepEqual(copy.state.board,board());
    assert.equal(copy.state.board[0].action.cardScale,1.25);
    assert(main.submit(edit(board()[0].editedRevision,'delete')));
    assert.equal(copy.state.board.length,1);assert.equal(board()[0].action.position[0],.5);
    copy.askForSync();assert.equal(copy.state.board.length,1);
    main.submit({type:'undo'});assert.deepEqual(copy.state.board,board());assert.equal(board()[0].id,id);
    assert.equal(board()[0].action.cardScale,1.25);assert.deepEqual(board()[0].action.position,[.3,.4]);
    main.submit({type:'undo'});assert.deepEqual(board()[0].action.position,[.2,.2]);
    main.submit({type:'undo'});assert.equal(board()[0].action.cardScale,undefined);assert.deepEqual(copy.state.board,board());
    assert.equal(main.boardSlots,2);assert.equal(copy.boardPoints,main.boardPoints);
    main.submit({type:'clear'});main.submit({type:'undo'});assert.equal(board().length,0);
  }finally{main.clearSnapshotTimers();copy.clearSnapshotTimers();}
});

test('recovering a deleted box leaves subsequent pupil writing in place',()=>{
  const teacher={id:'p',isTeacher:true},student={id:'s',isTeacher:false};
  const main=new ClassroomCollaboration({self:teacher,peers:()=>[],send:()=>true});
  main.submit({type:'text',text:card.title,color:'#183f36',position:[.5,.5],card});
  const box=main.state.board[0];main.submit({type:'permission',allowed:true});
  main.submit({type:'card-change',op:'delete',target:box.id,base:box.revision});
  const restore={type:'card-recover',target:box.id,change:main.state.revision};
  main.accept(student,{id:'note',action:{type:'text',text:'Resposta da aluna',color:'#111111',position:[.3,.8]}});
  assert.equal(main.accept(student,{id:'not-allowed',action:restore}),false);
  assert.equal(main.submit(restore),true);
  assert.deepEqual(main.state.board.map(e=>e.id),[box.id,'note']);
  assert.equal(main.submit(restore),false);assert.equal(main.boardSlots,2);
});

test('long typed annotations wrap and stay inside the sheet at all four corners',async()=>{
 const {drawBoardText}=await import('../aulas-online/board-card.mjs');
 for(const x of [0,1])for(const y of [0,1]) {
  const rows=[];
  const ctx={save(){},restore(){},measureText(t){return {width:parseInt(this.font)*.6*t.length};},
    fillText(t,left,base){rows.push(t);assert.ok(left>=0 && left+this.measureText(t).width<=768);
      assert.ok(base>=parseInt(this.font) && base+parseInt(this.font)*.2<=1024);}};
  const text='A'.repeat(160);
  drawBoardText(ctx,{position:[x,y],width:16,text},768,1024);
  assert.ok(rows.length>1);assert.equal(rows.join(''),text);
 }
});

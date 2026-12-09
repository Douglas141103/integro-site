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
      const body=JSON.parse(opts.body);assert.equal(body.store,false);assert.equal(body.messages[1].content.length,kind==='summary'?1:2);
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

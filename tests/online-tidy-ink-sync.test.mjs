import assert from 'node:assert/strict';
import test from 'node:test';
import {ClassroomCollaboration,validAction} from '../aulas-online/collaboration.mjs';
import {fromWireAction,toWireAction,paintTidyInk} from '../aulas-online/tidy-ink-wire.mjs';

const action=strokes=>({type:'tidy-ink',strokes,color:'#183f36',width:4});
// Numerator, fraction bar, denominator, and a separate dot at the right.
const fraction=action([
 [[.42,.25],[.44,.23],[.44,.32]],[[.40,.38],[.51,.38]],
 [[.42,.46],[.44,.44],[.48,.46],[.42,.53],[.48,.53]],[[.57,.40]],
]);
function dense(points=4096,count=96){
 let index=0;
 return action(Array.from({length:count},(_,k)=>Array.from({length:Math.floor(points/count)+(k<points%count?1:0)},()=>{
  const n=index++;return [(n+.5)/points,((n*37+.5)%points)/points];
 })));
}
function room(){
 const teacher={id:'t',name:'Professora',isTeacher:true},pupil={id:'p',name:'Aluno',isTeacher:false};
 const all=new Map(),errors=[],traffic=[];
 let drop=()=>false;
 function join(self){
  const model=new ClassroomCollaboration({self,coordinatorId:teacher.id,peers:()=>Array.from(all.values()).filter(m=>m.self.id!==self.id).map(m=>m.self),
   send:(id,payload)=>{
    const wire=JSON.stringify(payload);
    assert.ok(wire.length<=16384,'message fits the room channel code-unit limit');
    assert.ok(Buffer.byteLength(wire,'utf8')<=16384,'message fits a 16 KiB UTF-8 transport');
    traffic.push({from:self.id,to:id,payload,size:Buffer.byteLength(wire)});
    if(!drop(id,payload))all.get(id).receive(self,JSON.parse(wire));
    return true;
   },error:msg=>errors.push(msg)});
  all.set(self.id,model);if(!self.isTeacher)model.open(teacher);
  return model;
 }
 return {main:join(teacher),child:join(pupil),join,teacher,pupil,traffic,errors,setDrop:fn=>{drop=fn;}};
}
function sameLocations(original,received){
 assert.equal(received.strokes.length,original.strokes.length);
 original.strokes.forEach((stroke,i)=>{
  assert.equal(received.strokes[i].length,stroke.length);
  stroke.forEach((point,j)=>point.forEach((n,k)=>assert.ok(Math.abs(n-received.strokes[i][j][k])<=.5/1023+Number.EPSILON)));
 });
}

test('stacked fraction, dot and relative positions arrive as one board entry, one paint and one undo',()=>{
 const {main,child}=room();main.submit({type:'permission',allowed:true});child.submit(fraction);
 assert.equal(main.state.board.length,1);assert.deepEqual(child.state.board,main.state.board);
 const received=child.state.board[0].action;sameLocations(fraction,received);
 const calls=[],ctx={};for(const name of ['beginPath','moveTo','lineTo','stroke'])ctx[name]=(...args)=>calls.push([name,...args]);
 paintTidyInk(ctx,received,1200,720);
 const starts=calls.filter(op=>op[0]==='moveTo');assert.equal(starts.length,4);
 assert.ok(starts[0][2]<starts[1][2]&&starts[1][2]<starts[2][2]);
 assert.ok(starts[3][1]>starts[1][1]);assert.equal(calls.filter(op=>op[0]==='stroke').length,1);
 assert.equal(ctx.lineWidth,fraction.width);
 child.submit({type:'undo'});assert.equal(main.state.board.length,0);assert.equal(child.state.board.length,0);
 assert.equal(main.boardPoints,0);assert.equal(child.boardPoints,0);
});

test('4096 points in 96 strokes fit one request, event and late-join snapshot without plaintext point arrays',()=>{
 const {main,child,join,traffic}=room();main.submit({type:'permission',allowed:true});traffic.length=0;
 const big=dense();assert.ok(JSON.stringify(big).length>16384);
 child.submit(big);const late=join({id:'late',isTeacher:false,name:'Bia'});
 assert.deepEqual(late.state.board,main.state.board);assert.deepEqual(child.state.board,main.state.board);
 sameLocations(big,late.state.board[0].action);
 for(const [kind,property] of [['request','action'],['event','event'],['board-item','item']]){
  const packets=traffic.filter(({payload})=>payload.kind===kind);
  assert.equal(packets.length,1,kind);
  const child=packets[0].payload[property],a=child.action||child;
  assert.equal(a.strokes,undefined);assert.equal(a.lengths.length,96);assert.ok(a.ink.length<=13654);
 }
 assert.equal(late.ready,true);
});

test('bounds and invalid packed data cannot alter or partially commit the group',()=>{
 const big=dense(),wire=toWireAction(big);assert.ok(validAction(big));
 for(const bad of [action([]),action(Array(97).fill([[.3,.2]])),dense(4097),action([[]]),action([[[1,NaN]]]),action([[[-1,1]]]),action([[[0,1,1]]]),{...big,width:0}])assert.equal(validAction(bad),false);
 for(const bad of [{...wire,ink:wire.ink.slice(0,-1)},{...wire,lengths:[4097]},{...wire,lengths:[-1]},{...wire,ink:'!'+wire.ink.slice(1)},{...wire,color:'other'}])assert.equal(fromWireAction(bad),null);
 const single=toWireAction(action([[[1,1]]]));
 assert.equal(fromWireAction({...single,ink:single.ink.slice(0,-1)+'_'}),null,'reject non-zero padding');
 const {main,child,pupil,errors}=room();
 main.submit({type:'permission',allowed:true});child.submit(fraction);main.submit({type:'permission',allowed:false});
 const before=structuredClone(main.state);
 child.submit(big);assert.deepEqual(main.state,before);assert.deepEqual(child.state,before);assert.match(errors.at(-1),/liberar/);
 main.submit({type:'permission',allowed:true});
 const revision=main.state.revision;
 main.receive(pupil,{kind:'request',id:'malformed',action:{...wire,ink:'broken'}});
 assert.equal(main.state.revision,revision);assert.equal(main.state.board.length,1);
});

test('missed packets trigger a complete snapshot and duplicate revisions have no effect',()=>{
 const {main,child,teacher,setDrop}=room();let lost=false;
 setDrop((id,msg)=>{if(!lost&&id==='p'&&msg.kind==='event'){lost=true;return true;}return false;});
 main.submit(fraction);assert.notDeepEqual(child.state.board,main.state.board);
 main.submit({type:'chat',text:'Segunda alteração'});assert.deepEqual(child.state,main.state);assert.equal(child.ready,true);
 child.receive(teacher,{kind:'event',event:{...main.state.board[0],action:toWireAction(main.state.board[0].action)}});
 assert.equal(child.state.board.length,1);
 let omitted=false;
 setDrop((id,msg)=>{if(!omitted&&id==='p'&&msg.kind==='board-item'){omitted=true;return true;}return false;});
 child.open(teacher);assert.equal(omitted,true);assert.deepEqual(child.state,main.state);assert.equal(child.ready,true);
});

test('dense handwriting is bounded per sender and total board capacity is released by undo and clear',()=>{
 const {main,child,errors}=room(),big=dense(4096,64),person=main.self;
 for(let i=0;i<4;i++)assert.equal(main.submit(big),true);
 assert.equal(main.submit(big),false);assert.match(errors.at(-1),/Aguarde/);
 for(let i=4;i<12;i++){main.rates.delete(person.id);assert.equal(main.submit(big),true);}
 main.rates.delete(person.id);assert.equal(main.submit(big),false);assert.match(errors.at(-1),/cheio/);
 assert.equal(main.state.board.length,12);
 main.submit({type:'undo'});assert.equal(main.submit(big),true);
 main.submit({type:'clear'});assert.equal(main.boardPoints,0);assert.equal(child.boardPoints,0);assert.equal(main.state.board.length,0);
});

// The old client only recognises its original action kinds and exact next
// revision. Its snapshot accepts at most 800 board entries.
function oldClient(){
 let pending;
 const client={ready:false,state:{revision:0,allowed:false,board:[],chat:[]},receive(msg){
  if(msg.kind==='begin'){pending={revision:msg.revision,allowed:msg.allowed,board:[],chat:[]};client.ready=false;}
  else if(pending&&msg.kind==='board-item'&&pending.board.length<800&&msg.item.action.type==='draw'&&msg.item.action.points.length<=64)pending.board.push(msg.item);
  else if(pending&&msg.kind==='chat-item')pending.chat.push(msg.item);
  else if(pending&&msg.kind==='ready'){client.state=pending;pending=null;client.ready=true;}
  else if(client.ready&&msg.kind==='event'&&msg.event.revision===client.state.revision+1){
   const {action:a}=msg.event,state=client.state;
   if(!['chat','draw','undo','clear','permission'].includes(a.type))return;
   state.revision=msg.event.revision;
   if(a.type==='draw')state.board.push(msg.event);
   if(a.type==='chat')state.chat.push(msg.event);
   if(a.type==='permission')state.allowed=a.allowed;
   if(a.type==='clear')state.board=[];
   if(a.type==='undo'){
    const last=[...state.board].reverse().find(e=>msg.event.isTeacher||e.author===msg.event.author);
    if(last)state.board=state.board.filter(e=>e.author!==last.author||e.action.stroke!==last.action.stroke);
   }
  }
 }};return client;
}
test('legacy student receives separate strokes, successive chat revisions, a late snapshot, and grouped undo',()=>{
 const owner={id:'new-teacher',name:'Professora',isTeacher:true},old={id:'old',name:'Aluno',isTeacher:false},late={id:'old-late',name:'Aluna',isTeacher:false};
 const replicas=new Map([[old.id,oldClient()]]);
 const peers=[old];
 const main=new ClassroomCollaboration({self:owner,coordinatorId:owner.id,peers:()=>peers,send:(id,msg)=>{
  assert.ok(JSON.stringify(msg).length<=16384);replicas.get(id).receive(structuredClone(msg));return true;
 }});
 main.open(old);main.receive(old,{kind:'sync'});
 main.submit({type:'permission',allowed:true});
 const two=action([Array.from({length:100},(_,i)=>[i/100,.3]),[[.3,.6],[.4,.6]]]);
 main.submit(two);main.submit({type:'chat',text:'Depois do desenho'});
 const active=replicas.get(old.id);
 assert.equal(active.state.board.length,3);assert.equal(new Set(active.state.board.map(e=>e.action.stroke)).size,1);
 assert.deepEqual(active.state.board[0].action.points.at(-1),active.state.board[1].action.points[0]);
 assert.equal(active.state.chat.at(-1).action.text,'Depois do desenho');
 peers.push(late);replicas.set(late.id,oldClient());main.receive(late,{kind:'sync'});
 const arrived=replicas.get(late.id);assert.equal(arrived.ready,true);assert.equal(arrived.state.board.length,3);
 main.submit({type:'undo'});main.submit({type:'chat',text:'Continuamos'});
 for(const client of replicas.values()){assert.equal(client.state.board.length,0);assert.equal(client.state.chat.at(-1).action.text,'Continuamos');}
});

test('new secondary teacher sees an actionable error with the old coordinator and can still send chat',()=>{
 const owner={id:'old-main',name:'Professor',isTeacher:true},side={id:'phone',name:'Professor',isTeacher:true},sent=[];
 const model=new ClassroomCollaboration({self:side,coordinatorId:owner.id,peers:()=>[owner],send:(_id,msg)=>{sent.push(msg);return true;}});
 model.receive(owner,{kind:'begin',revision:6,allowed:true});model.receive(owner,{kind:'ready'});
 assert.equal(model.ready,true);
 assert.throws(()=>model.submit(fraction),/atualizar.*aparelho principal/);
 assert.equal(sent.filter(msg=>msg.kind==='request').length,0);
 model.submit({type:'chat',text:'Vou atualizar'});assert.equal(sent.at(-1).action.text,'Vou atualizar');
 model.receive(owner,{kind:'begin',tidyInk:1,revision:7,allowed:true});model.receive(owner,{kind:'ready'});
 model.submit(fraction);assert.ok(sent.at(-1).action.ink);
});

test('crossing channel-open notifications send the initial board only once, in the native format',()=>{
 const owner={id:'main',name:'Professora',isTeacher:true},student={id:'s',name:'Aluno',isTeacher:false};
 const queue=[],sent=[],models=new Map();
 function mount(me,remote){
  const m=new ClassroomCollaboration({self:me,coordinatorId:owner.id,peers:()=>models.has(remote.id)?[remote]:[],
   send:(id,msg)=>{const p={id,msg:structuredClone(msg),me};queue.push(p);sent.push(p);return true;}});
  models.set(me.id,m);return m;
 }
 const master=mount(owner,student);master.submit(fraction);
 const viewer=mount(student,owner);
 master.open(student);viewer.open(owner);
 while(queue.length){const {id,msg,me}=queue.shift();models.get(id).receive(me,msg);}
 assert.equal(sent.filter(p=>p.msg.kind==='begin').length,1);
 assert.equal(sent.filter(p=>p.msg.kind==='board-item').length,1);
 assert.ok(sent.find(p=>p.msg.kind==='board-item').msg.item.action.ink);
 assert.deepEqual(master.state.board,viewer.state.board);
});

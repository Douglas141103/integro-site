import {mountSheets} from './board-sheets.mjs?v=20261221-folhas1';
import {mountBoardPalette} from './board-palette.mjs?v=20261209-box1';
import {validCard,cleanCard,drawCard,drawBoardText,cardScales} from './board-card.mjs?v=20261221-escala1';
import {mountCardControls} from './board-card-controls.mjs?v=20261209-boxedit1';
import {mountCardEditor,showCardText} from './board-card-editor.mjs?v=20261221-print1';
import {mountBoardZoom} from './board-zoom.mjs?v=20261209-box1';
import {BoardPaper} from './board-paper.mjs?v=20261221-folhas1';
import {validTidyInk,normalizeTidyInk,toWireAction,fromWireAction,paintTidyInk,boardPointCount,legacySlots,legacyItems} from './tidy-ink-wire.mjs?v=20261209-box1';
import {mountInkTools} from './ink-tools.mjs?v=20261223-traco1';
import {RoomInkPreview} from './live-ink-preview.mjs?v=20261209-aovivo1';
import {validMathAction,normalizeMathAction,drawMathAction,mountMathBoard} from './math-board.mjs?v=20261221-escala1';
const colors=['#183f36','#111111','#c43f3f','#245edb','#14814d','#e69b16','#873ab8','#ffffff'];
const point=p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&n>=0&&n<=1);
const rounded=p=>p.map(n=>Math.round(n*10000)/10000);
const integerSheet=n=>Number.isInteger(n)&&n>=1&&n<=100;
const boardKinds=['draw','text','math','tidy-ink'];
// Keep the same total ink capacity as 800 traditional 64-point strokes.
const maxBoardPoints=800*64;
const wireEvent=e=>e.action.type==='tidy-ink'?{...e,action:toWireAction(e.action)}:e;
function readEvent(e){
 if(!e||!validEventId(e.id))return null;
 const action=fromWireAction(e.action);
 if(!validAction(action)||action.type==='sheet'||(action.card||isCardEdit(action.type))&&e.isTeacher!==true)return null;
 return action===e.action?e:{...e,action};
}
const validEventId=id=>typeof id==='string'&&id.length>0&&id.length<=80;
const isCardEdit=kind=>kind==='card-change'||kind==='card-revert';
const revision=n=>Number.isSafeInteger(n)&&n>=0;
const validCardEntry=e=>e?.isTeacher===true&&validEventId(e.id)&&validEventId(e.author)&&revision(e.revision)&&
 e.action?.type==='text'&&validCard(e.action.card)&&validAction(e.action);
function normalize(a){
 if(a.type==='tidy-ink')return normalizeTidyInk(a);
 if(a.type==='math')return normalizeMathAction(a);
 if(a.type==='chat')return {type:a.type,text:a.text.trim()};
 if(a.type==='text')return {type:a.type,text:a.text.trim(),color:a.color,position:rounded(a.position),...(a.width===undefined?{}:{width:a.width}),...(a.card?{card:cleanCard(a.card),centered:a.centered===true,...(a.cardScale===undefined?{}:{cardScale:a.cardScale})}:{})};
 if(a.type==='card-change')return {type:a.type,target:a.target,base:a.base,op:a.op,...(a.op==='move'?{position:rounded(a.position)}:a.op==='resize'?{scale:a.scale}:{})};
 if(a.type==='draw')return {type:a.type,stroke:a.stroke,color:a.color,width:a.width,points:a.points.map(rounded)};
 if(a.type==='permission')return {type:a.type,allowed:a.allowed};
 return {type:a.type};
}
export function validAction(a){
 if(!a||typeof a!=='object')return false;
 if(a.type==='sheet')return integerSheet(a.index);
 if(a.type==='tidy-ink')return validTidyInk(a);
 if(a.type==='math')return validMathAction(a);
 if(a.type==='chat')return typeof a.text==='string'&&a.text.trim().length>0&&a.text.length<=2000;
 if(a.type==='draw')return typeof a.stroke==='string'&&a.stroke.length<=80&&colors.includes(a.color)&&[2,4,8,16].includes(a.width)&&Array.isArray(a.points)&&a.points.length>=1&&a.points.length<=64&&a.points.every(point);
 if(a.type==='text')return typeof a.text==='string'&&a.text.trim().length>0&&a.text.length<=160&&point(a.position)&&colors.includes(a.color)&&(a.card===undefined||validCard(a.card))&&(a.cardScale===undefined||cardScales.includes(a.cardScale))&&(a.width===undefined||[2,4,8,16].includes(a.width));
 if(a.type==='card-change')return validEventId(a.target)&&revision(a.base)&&(a.op==='delete'||a.op==='resize'&&cardScales.includes(a.scale)||a.op==='move'&&point(a.position));
 if(a.type==='card-recover')return validEventId(a.target)&&revision(a.change);
 if(a.type==='card-revert')return revision(a.change)&&validCardEntry(a.before);
 return ['clear','undo'].includes(a.type)||(a.type==='permission'&&typeof a.allowed==='boolean');
}
export class ClassroomCollaboration {
 constructor({self,send,peers,coordinatorId,changed=()=>{},paperChanged=()=>{},error=()=>{}}){
  this.self=self;this.send=send;this.peers=peers;this.changed=changed;this.error=error;
  this.coordinatorId=coordinatorId??(self.isTeacher?self.id:peers().find(p=>p.isTeacher)?.id);
  this.state={revision:0,allowed:false,chat:[],board:[]};this.ready=this.isCoordinator;this.rates=new Map();this.seen=new Set();
  this.paper=new BoardPaper(this,paperChanged);this.boardPoints=0;this.boardSlots=0;this.syncRetried=false;
  this.tidyPeers=new Set();this.legacyRevision=new Map();this.coordinatorTidy=false;this.clearRevision=0;
  this.snapshotFallback=new Map();this.sentSnapshot=new Set();this.waitingForSync=false;
  this.sheet=1;this.sheetCount=1;this.sheets=new Map();this.copying=0;this.coordinatorSheets=false;
  this.cardEditPeers=new Set();this.cardHistory=[];
 }
 get isCoordinator(){return this.self.isTeacher&&this.self.id===this.coordinatorId;}
 clearSnapshotTimers(){
  for(const timer of this.snapshotFallback.values())clearTimeout(timer);
  this.snapshotFallback.clear();
 }
 setCoordinator(id){
  if(id===this.coordinatorId)return;
  this.clearSnapshotTimers();this.sentSnapshot.clear();this.waitingForSync=false;
  this.copying=0;this.coordinatorSheets=false;this.coordinatorId=id;this.pending=null;this.paper.incoming.clear();this.ready=this.isCoordinator;this.coordinatorTidy=false;this.syncRetried=false;this.notify();
  if(this.isCoordinator){for(const person of this.peers())this.open(person);}
  else if(id)this.askForSync();
 }
 notify(event){this.changed(this.state,this.ready,event);}
 askForSync(){
  this.waitingForSync=true;
  if(!this.send(this.coordinatorId,{kind:'sync',tidyInk:1,cardEdits:1}))this.waitingForSync=false;
 }
 requestSnapshot(){
  this.pending=null;this.ready=false;this.notify();
  if(!this.syncRetried){this.syncRetried=true;this.askForSync();}
 }
 open(person){
  if(this.isCoordinator){
   if(this.snapshotFallback.has(person.id))return;
   if(this.sentSnapshot.has(person.id)){this.send(person.id,{kind:'ink-capabilities',tidyInk:1});return;}
   // Both legacy and current clients request a snapshot when their channel opens.
   // Give it time to arrive instead of filling the outbox with two full snapshots.
   this.snapshotFallback.set(person.id,setTimeout(()=>this.sendSnapshot(person.id),1000));
   this.send(person.id,{kind:'ink-capabilities',tidyInk:1});
  }else if(person.id===this.coordinatorId&&!this.waitingForSync){this.syncRetried=false;this.askForSync();}
 }
 // Only the displayed sheet is live. Frozen sheets never include chat or class permissions.
 captureSheet(){
  return {board:this.state.board,paper:this.paper.value,history:this.cardHistory,
   points:this.boardPoints,slots:this.boardSlots};
 }
 sheetAt(index){return index===this.sheet?this.captureSheet():this.sheets.get(index);}
 switchSheet(index){
  if(!this.isCoordinator||!this.ready||!integerSheet(index)||index>this.sheetCount+1||index===this.sheet)return false;
  const saved=this.sheets.get(index);
  if(!saved&&index<=this.sheetCount)return false;
  const epoch=++this.state.revision;
  this.sheets.set(this.sheet,{...this.captureSheet(),stamp:epoch});
  this.sheetCount=Math.max(this.sheetCount,index);
  this.sheet=index;this.sheets.delete(index);
  this.clearRevision=epoch;
  this.state.board=saved?.board??[];this.cardHistory=saved?.history??[];
  this.boardPoints=saved?.points??0;this.boardSlots=saved?.slots??0;
  this.paper.incoming.clear();this.paper.value=saved?.paper??null;
  this.paper.changed(this.paper.value);
  this.notify({action:{type:'sheet',index},revision:epoch});
  // Reuse the existing snapshot format so older pupils also follow the teacher.
  for(const peer of this.peers())this.sendSnapshot(peer.id);
  return true;
 }
 requestMissingSheet(){
  if(!this.self.isTeacher||this.isCoordinator||!this.ready||this.copying||!this.coordinatorSheets)return;
  for(let i=1;i<=this.sheetCount;i++){
   if(i===this.sheet||this.sheets.has(i))continue;
   this.copying=i;
   if(!this.send(this.coordinatorId,{kind:'sheet-copy',index:i,epoch:this.clearRevision}))this.copying=0;
   return;
  }
 }
 sendSnapshot(id,archive=0){
  const page=this.sheetAt(archive||this.sheet);
  if(!page)return;
  clearTimeout(this.snapshotFallback.get(id));this.snapshotFallback.delete(id);this.sentSnapshot.add(id);
  const native=this.tidyPeers.has(id);
  if(!native)this.legacyRevision.set(id,this.state.revision);else this.legacyRevision.delete(id);
  const chat=archive?[]:this.state.chat;
  this.send(id,{kind:'begin',tidyInk:1,boardCards:1,cardEdits:1,revision:this.state.revision,clearRevision:this.clearRevision,
   sheet:archive||this.sheet,sheetCount:this.sheetCount,archive:Boolean(archive),stamp:page.stamp,
   stamps:archive?undefined:Array.from({length:this.sheetCount},(_,i)=>this.sheets.get(i+1)?.stamp||0),
   allowed:this.state.allowed,boardCount:native?page.board.length:page.slots,chatCount:chat.length});
  this.paper.transmit(id,page.paper);
  for(const item of page.board){
   if(native)this.send(id,{kind:'board-item',item:wireEvent(item)});
   else for(const part of legacyItems(item))this.send(id,{kind:'board-item',item:part});
  }
  for(const item of chat)this.send(id,{kind:'chat-item',item});
  if(this.cardEditPeers.has(id)&&this.peers().some(peer=>peer.id===id&&peer.isTeacher)){
   for(const record of page.history)this.send(id,{kind:'card-history',record});
  }
  this.send(id,{kind:'ready'});
 }
 closed(person){
  this.cardEditPeers.delete(person.id);
  this.paper.incoming.delete(person.id);this.tidyPeers.delete(person.id);this.legacyRevision.delete(person.id);
  clearTimeout(this.snapshotFallback.get(person.id));this.snapshotFallback.delete(person.id);this.sentSnapshot.delete(person.id);
  if(person.id===this.coordinatorId){this.copying=0;this.ready=false;this.pending=null;this.coordinatorTidy=false;this.waitingForSync=false;this.notify();}
 }
 submit(action){
  if(!this.ready)throw Error('Aguarde o chat e o quadro conectarem ao professor.');
  if(!validAction(action))throw Error('Confira o conteúdo antes de enviar.');
  if(action.type==='card-revert')return false;
  if(['card-change','card-recover'].includes(action.type)&&!this.isCoordinator&&!this.coordinatorCardEdits)throw Error('Atualize o quadro no aparelho principal do professor para editar boxes.');
  if(action.card&&!this.isCoordinator&&!this.coordinatorCards)throw Error('Atualize a página do aparelho principal do professor para inserir boxes.');
  if(action.type==='tidy-ink'&&!this.isCoordinator&&!this.coordinatorTidy)throw Error('Peça ao professor para atualizar a página no aparelho principal e tente enviar a escrita novamente.');
  if(action.type==='sheet'&&!this.isCoordinator&&!this.coordinatorSheets)throw Error('Atualize o aparelho principal do professor para trocar de folha.');
  const request={kind:'request',id:crypto.randomUUID(),action,sheet:this.sheet};
  if(action.type!=='chat'&&action.type!=='permission')request.clearRevision=this.clearRevision;
  if(this.isCoordinator)return this.accept(this.self,request);
  else{
   const teacher=this.peers().find(p=>p.isTeacher&&p.id===this.coordinatorId);
   if(!teacher||!this.send(teacher.id,{...request,action:toWireAction(action)}))throw Error('O professor está desconectado. Aguarde e tente novamente.');
   return true;
  }
 }
 receive(person,msg){
  if(!msg||typeof msg!=='object')return;
  if(msg.kind==='board-paper'){
   if(this.isCoordinator&&((msg.sheet!==undefined&&msg.sheet!==this.sheet)||(msg.epoch!==undefined&&msg.epoch!==this.clearRevision)))return;
   if(!this.isCoordinator&&this.pending)this.snapshot.paper.receive(person,msg);
   else this.paper.receive(person,msg);
   return;
  }
  if(this.isCoordinator){
   if(msg.kind==='request')this.accept(person,msg,true);
   else if(msg.kind==='sheet-copy'&&person.isTeacher&&integerSheet(msg.index)&&msg.index!==this.sheet&&msg.epoch===this.clearRevision){
    this.sendSnapshot(person.id,msg.index);
   }else if(msg.kind==='sync'){
    if(msg.cardEdits===1)this.cardEditPeers.add(person.id);else this.cardEditPeers.delete(person.id);
    if(msg.tidyInk===1)this.tidyPeers.add(person.id);else this.tidyPeers.delete(person.id);
    this.sendSnapshot(person.id);
   }
   return;
  }
  // The sender comes from the authenticated peer, never from message contents.
  if(!person.isTeacher||person.id!==this.coordinatorId)return;
  if(msg.kind==='ink-capabilities'){if(!this.waitingForSync&&!this.ready)this.askForSync();return;}
  if(msg.kind==='error'){this.error(String(msg.message).slice(0,200));return;}
  if(msg.kind==='begin'&&Number.isSafeInteger(msg.revision)&&typeof msg.allowed==='boolean'){
   const sheet=msg.sheet??1,count=msg.sheetCount??1;
   if(!integerSheet(sheet)||!integerSheet(count)||sheet>count)return;
   const archive=msg.archive===true;
   if(archive&&(!this.self.isTeacher||sheet===this.sheet||!revision(msg.stamp)))return;
   this.pending={revision:msg.revision,allowed:msg.allowed,board:[],chat:[]};
   const connected=this.ready;
   if(!archive){this.ready=false;this.copying=0;this.coordinatorSheets=msg.sheet!==undefined;}
   this.coordinatorTidy=msg.tidyInk===1;this.coordinatorCards=msg.boardCards===1;this.coordinatorCardEdits=msg.cardEdits===1;this.waitingForSync=false;
   this.pendingCardHistory=[];
   this.snapshot={sheet,count,archive,stamp:msg.stamp,stamps:msg.stamps,connected,paper:new BoardPaper(this,()=>{}),boardCount:msg.boardCount,chatCount:msg.chatCount,points:0,slots:0,valid:true,
    clearRevision:Number.isSafeInteger(msg.clearRevision)&&msg.clearRevision>=0&&msg.clearRevision<=msg.revision?msg.clearRevision:this.clearRevision};
   return;
  }else if(msg.kind==='board-item'&&this.pending){
   const e=readEvent(msg.item);
   if(e&&boardKinds.includes(e.action.type)&&(this.snapshot.slots+=legacySlots(e.action))<=800&&(this.snapshot.points+=boardPointCount(e.action))<=maxBoardPoints)this.pending.board.push(e);
   else this.snapshot.valid=false;
   return;
  }else if(msg.kind==='card-history'&&this.pending&&this.self.isTeacher){
   const r=msg.record;
   if(this.pendingCardHistory.length<32&&revision(r?.change)&&r.change<=this.pending.revision&&validCardEntry(r.before))this.pendingCardHistory.push(r);
   return;
  }else if(msg.kind==='chat-item'&&this.pending){
   if(this.pending.chat.length<100&&msg.item?.action?.type==='chat'&&validAction(msg.item.action))this.pending.chat.push(msg.item);
   else this.snapshot.valid=false;
   return;
  }else if(msg.kind==='ready'&&this.pending){
   const {boardCount,chatCount,points,valid}=this.snapshot;
   if(!valid||(boardCount!==undefined&&boardCount!==this.pending.board.length)||(chatCount!==undefined&&chatCount!==this.pending.chat.length)){this.requestSnapshot();return;}
   const {sheet,count,paper,archive,stamp,stamps,connected}=this.snapshot;
   if(archive){
    if(this.snapshot.clearRevision===this.clearRevision&&sheet<=this.sheetCount){
     this.sheets.set(sheet,{board:this.pending.board,history:this.pendingCardHistory,paper:paper.value,points,slots:this.snapshot.slots,stamp});
    }
    this.pending=null;this.copying=0;this.requestMissingSheet();this.notify();return;
   }
   const switched=sheet!==this.sheet;
   if(switched&&connected&&this.state.revision+1===this.pending.revision){
    this.sheets.set(this.sheet,{...this.captureSheet(),stamp:this.pending.revision});
   }
   for(const [idx,saved] of this.sheets){
    if(idx===sheet||idx>count||saved.stamp!==stamps?.[idx-1])this.sheets.delete(idx);
   }
   this.sheet=sheet;this.sheetCount=count;
   const cleared=this.clearRevision!==this.snapshot.clearRevision;
   this.clearRevision=this.snapshot.clearRevision;
   this.cardHistory=this.pendingCardHistory;
   this.state=this.pending;this.pending=null;this.ready=true;this.boardPoints=points;this.boardSlots=this.snapshot.slots;this.syncRetried=false;
   this.paper.incoming.clear();this.paper.value=paper.value;this.paper.changed(paper.value);
   this.requestMissingSheet();
   if(switched||cleared){this.notify({action:{type:switched?'sheet':'clear'},revision:this.clearRevision});return;}
  }else if(msg.kind==='event'&&this.ready){
   if(msg.event?.revision<=this.state.revision)return;
   const e=readEvent(msg.event);
   if(!e||e.revision!==this.state.revision+1||this.boardPoints+boardPointCount(e.action)>maxBoardPoints||this.boardSlots+legacySlots(e.action)>800){this.requestSnapshot();return;}
   this.apply(e);this.notify(e);return;
  }
  else return;
  this.notify();
 }
 accept(person,request,wire=false){
  if(!request.action||!validEventId(request.id)||this.seen.has(person.id+request.id))return false;
  const kind=request.action.type,now=Date.now();let bucket=this.rates.get(person.id);
  if(!bucket||now-bucket.start>10000)bucket={start:now,total:0,chat:0,points:0};
  bucket.total++;if(kind==='chat')bucket.chat++;this.rates.set(person.id,bucket);
  const reject=message=>{if(person.id===this.self.id)this.error(message);else this.send(person.id,{kind:'error',message});return false;};
  if(!(person.isTeacher&&kind==='clear')&&(bucket.total>180||kind==='chat'&&bucket.chat>12))return reject('Aguarde um pouco antes de enviar mais conteúdo.');
  if(kind==='sheet'&&!person.isTeacher)return reject('Somente o professor pode mudar de folha.');
  if(!person.isTeacher&&request.action.card)return reject('Somente o professor pode inserir boxes.');
  if(!person.isTeacher&&(['clear','permission'].includes(kind)||kind!=='chat'&&!this.state.allowed))return reject('O professor precisa liberar o quadro para os alunos.');
  const a=wire?fromWireAction(request.action):request.action;
  if(!validAction(a)||kind==='card-revert')return false;
  if(!['permission','chat'].includes(kind)){
   if(request.sheet!==undefined&&request.sheet!==this.sheet)return false;
   if(request.clearRevision!==undefined&&request.clearRevision!==this.clearRevision)return false;
  }
  if(kind==='sheet'){
   if(request.clearRevision!==this.clearRevision||!this.switchSheet(a.index))return reject('Folha indisponível. Aguarde a sincronização do quadro.');
   this.seen.add(person.id+request.id);
   return true;
  }
  let recover;
  if(kind==='card-recover'){
   if(!person.isTeacher)return reject('Somente o professor pode recuperar boxes.');
   recover=this.cardHistory.find(r=>r.change===a.change&&r.op==='delete'&&r.before.id===a.target);
   if(!recover||this.state.board.some(e=>e.id===a.target))return reject('O box já foi recuperado ou saiu do histórico.');
   if(this.boardSlots>=800||this.boardPoints+boardPointCount(recover.before.action)>maxBoardPoints)return reject('Abra espaço no quadro antes de recuperar o box.');
  }
  if(kind==='card-change'){
   if(!person.isTeacher)return reject('Somente o professor pode editar boxes.');
   const item=this.state.board.find(e=>e.id===a.target&&e.action.card);
   if(!item||(item.editedRevision??item.revision)!==a.base)return reject('Esse box já foi alterado. Selecione-o novamente.');
  }
  const cost=boardPointCount(a);
  if(kind==='tidy-ink'&&(bucket.points+=cost)>16384)return reject('Aguarde um pouco antes de enviar mais escrita.');
  if(boardKinds.includes(kind)&&(this.boardSlots+legacySlots(a)>800||this.boardPoints+cost>maxBoardPoints))return reject('O quadro está cheio. O professor pode abrir uma nova folha sem apagar esta.');
  this.seen.add(person.id+request.id);if(this.seen.size>3000)this.seen.delete(this.seen.values().next().value);
  const event={revision:this.state.revision+1,id:request.id,author:person.id,name:person.name,isTeacher:person.isTeacher===true,time:now,action:normalize(a)};
  const previous=this.cardHistory.at(-1);
  if(recover)event.action={type:'card-revert',change:recover.change,before:recover.before};
  if(kind==='undo'&&person.isTeacher&&previous&&previous.change>(this.state.board.at(-1)?.revision??0)){
   event.action={type:'card-revert',change:previous.change,before:previous.before};
  }
  this.apply(event);this.notify(event);
  const packet={kind:'event',event:wireEvent(event)};
  for(const peer of this.peers()){
   if(isCardEdit(event.action.type)&&!this.cardEditPeers.has(peer.id)){this.sendSnapshot(peer.id);continue;}
   if(this.tidyPeers.has(peer.id)){this.send(peer.id,packet);continue;}
   let revision=this.legacyRevision.get(peer.id)??event.revision-1;
   for(const part of legacyItems(event)){this.send(peer.id,{kind:'event',event:{...part,revision:++revision}});}
   this.legacyRevision.set(peer.id,revision);
  }
  return true;
 }
 apply(event){
  const a=event.action;this.state.revision=event.revision;
  if(a.type==='chat'){this.state.chat.push(event);this.state.chat=this.state.chat.slice(-100);}
  if(boardKinds.includes(a.type)){this.state.board.push(event);this.boardPoints+=boardPointCount(a);this.boardSlots+=legacySlots(a);}
  if(a.type==='clear'){this.clearRevision=event.revision;this.state.board=[];this.boardPoints=0;this.boardSlots=0;this.cardHistory=[];}
  if(a.type==='card-change'){
   const index=this.state.board.findIndex(e=>e.id===a.target&&e.action.card);
   if(index<0)return;
   const before=this.state.board[index];
   if(this.self.isTeacher){
    this.cardHistory.push({change:event.revision,op:a.op,before});
    if(this.cardHistory.length>32)this.cardHistory.shift();
   }
   if(a.op==='delete'){
    this.state.board.splice(index,1);this.boardPoints-=boardPointCount(before.action);this.boardSlots-=1;
   }else{
    const patch=a.op==='resize'?{cardScale:a.scale}:{position:a.position,centered:false};
    this.state.board[index]={...before,editedRevision:event.revision,action:{...before.action,...patch}};
   }
  }
  if(a.type==='card-revert'){
   const restored={...a.before,editedRevision:event.revision};
   const index=this.state.board.findIndex(e=>e.id===restored.id&&e.action.card);
   if(index>=0)this.state.board[index]=restored;
   else{
    const next=this.state.board.findIndex(e=>e.revision>restored.revision);
    this.state.board.splice(next<0?this.state.board.length:next,0,restored);
    this.boardPoints+=boardPointCount(restored.action);this.boardSlots+=1;
   }
   this.cardHistory=this.cardHistory.filter(record=>record.change!==a.change);
  }
  if(a.type==='permission')this.state.allowed=a.allowed;
  if(a.type==='undo'){
   const last=[...this.state.board].reverse().find(e=>event.isTeacher||e.author===event.author);
   if(last){
    this.state.board=this.state.board.filter(e=>!(e.author===last.author&&(last.action.type==='draw'?e.action.type==='draw'&&e.action.stroke===last.action.stroke:e.id===last.id)));
    this.boardPoints=this.state.board.reduce((sum,e)=>sum+boardPointCount(e.action),0);
    this.boardSlots=this.state.board.reduce((sum,e)=>sum+legacySlots(e.action),0);
   }
  }
 }
}

// Read the current board, so a cleared or undone entry is never reused in a later review.
export function previousBoardInk(board,author,width,height){
 const recent=[];
 let points=0;
 for(let i=board.length-1;i>=0&&recent.length<96&&points<12000;i--){
  const {action,author:owner}=board[i];
  // A white eraser can cover any author's previous ink.
  if(action.type==='draw'&&action.color==='#ffffff')break;
  if(owner!==author||action.color==='#ffffff')continue;
  const paths=action.type==='tidy-ink'?action.strokes:action.type==='draw'?[action.points]:[];
  for(let j=paths.length-1;j>=0&&recent.length<96&&points<12000;j--){
   const path=paths[j];
   points+=path.length;
   recent.push(path.map(([x,y])=>[x*width,y*height]));
  }
 }
 return recent.reverse();
}
export function mountCollaboration(root,room,recognize,generateCard,zipSync){
 const $=id=>root.querySelector('#'+id);const canvas=$('board-canvas'),ctx=canvas.getContext('2d');
 const zoom=mountBoardZoom(root);
 const reader=$('board-card-reader');let readerKeys='';
 function updateReader(board){
  const boxes=board.filter(item=>item.action.card);
  const keys=boxes.map(item=>item.id).join(',');if(keys===readerKeys)return;readerKeys=keys;
  const content=reader.querySelector('div');content.replaceChildren();reader.hidden=!boxes.length;
  for(const {action} of boxes){const article=root.ownerDocument.createElement('article');showCardText(article,action.card);content.append(article);}
 }
 const self={id:room.self.member_id,name:room.self.name,isTeacher:room.self.isTeacher};
 let model,stroke=null,pending=[],lastPoint=null,lastFlush=0,chatRevision='',drawing=false,disposed=false;
 let sheets,cardEditor,cardControls,ink,live,mathBoard,palette,pointerId=null,strokeStyle,paperImage=null;
 const canDraft=()=>self.isTeacher&&!room.closed&&$('board-tool').value==='ink-ai';
 const canDraw=()=>canDraft()||(model.ready&&(self.isTeacher||model.state.allowed));
 const updateCanvasAccess=()=>{const writable=canDraw();canvas.setAttribute('aria-disabled',String(!writable));canvas.style.cursor=writable?'crosshair':'not-allowed';};
 const error=message=>{$('collab-status').textContent=message;};
 const send=action=>{try{return model.submit(action)!==false;}catch(e){error(e.message);return false;}};
 const clearDraft=()=>{drawing=false;pending=[];lastPoint=null;stroke=null;ink?.clear();live?.clear();};
 const renderSheet=(ctx,board,paperImage)=>{
  const boxes=[];
  ctx.clearRect(0,0,canvas.width,canvas.height);ctx.lineCap='round';ctx.lineJoin='round';
  for(const item of board){const a=item.action;ctx.fillStyle=a.color;ctx.strokeStyle=a.color;
   ctx.globalCompositeOperation=a.type==='draw'&&a.color==='#ffffff'?'destination-out':'source-over';
   if(a.card){const bounds=drawCard(ctx,a,canvas.width,canvas.height);if(cardControls)boxes.push({entry:item,bounds});}
   else if(a.type==='tidy-ink'){paintTidyInk(ctx,a,canvas.width,canvas.height);}
   else if(a.type==='math'){drawMathAction(ctx,a,canvas.width,canvas.height);}
   else if(a.type==='text'){drawBoardText(ctx,a,canvas.width,canvas.height);}
   else{ctx.lineWidth=a.width;ctx.beginPath();a.points.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](p[0]*canvas.width,p[1]*canvas.height));if(a.points.length===1){ctx.lineTo(a.points[0][0]*canvas.width+.1,a.points[0][1]*canvas.height);}ctx.stroke();}
  }
  ctx.globalCompositeOperation='destination-over';
  if(paperImage){
   const scale=Math.min(canvas.width/paperImage.naturalWidth,canvas.height/paperImage.naturalHeight);
   const w=paperImage.naturalWidth*scale,h=paperImage.naturalHeight*scale;
   ctx.drawImage(paperImage,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
  }
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.globalCompositeOperation='source-over';
  return boxes;
 };
 const paint=state=>{
  const boxes=renderSheet(ctx,state.board,paperImage);
  cardControls?.update(boxes,model.ready&&!room.closed);
 };
 const changePaper=paper=>{
  paperImage=null;
  $('board-remove-paper').hidden=!self.isTeacher||!paper;
  if(!paper){paint(model.state);return;}
  const image=new root.ownerDocument.defaultView.Image();
  image.onload=()=>{if(!disposed&&model.paper.value===paper){paperImage=image;paint(model.state);}};
  image.onerror=()=>{if(!disposed&&model.paper.value===paper)error('Não foi possível exibir o material. Peça ao professor para compartilhar novamente.');};
  image.src=paper.dataUrl;
 };
 model=new ClassroomCollaboration({self,coordinatorId:room.self.coordinator_id,send:(id,msg)=>room.sendData(id,msg),peers:()=>[...room.peers.values()].map(p=>p.person),error,paperChanged:changePaper,
  changed(state,ready,event){
   if(disposed)return;
   const switched=sheets?.update();
   if(switched||event?.action.type==='clear'){
    clearDraft();$('board-clear-confirm').hidden=true;$('board-clear').setAttribute('aria-expanded','false');
   }
   if(switched){
    $('board-fit').click();
    ink?.restoreDraft(sheets.takeDraft());
   }
   if(!switched&&(!event||event.action.type==='undo'||event.action.type==='draw'&&event.action.color==='#ffffff'))ink?.invalidateContext();
   paint(state);cardEditor?.refresh();
   if(switched||!event||event.action.card||isCardEdit(event.action.type)||['undo','clear'].includes(event.action.type))updateReader(state.board);
   if(event?.action.type==='chat'&&event.author!==self.id){
    root.dispatchEvent(new root.ownerDocument.defaultView.Event('room-chat-received',{bubbles:true}));
   }
   const allowed=ready&&(self.isTeacher||state.allowed);
   if(!self.isTeacher&&tidyOption){
    const hideTidy=!(allowed&&model.coordinatorTidy);
    if(tidyOption.hidden!==hideTidy){
     tidyOption.hidden=hideTidy;
     if(hideTidy&&tool.value==='ink-ai')tool.value='pen';
     palette?.refresh();
    }
   }
   updateCanvasAccess();
   if(drawing&&!allowed){drawing=false;pending=[];}
   ink?.update();mathBoard?.setWritable(allowed);
   $('board-permission').checked=state.allowed;$('board-undo').disabled=!allowed;$('chat-send').disabled=!ready;$('chat-message').disabled=!ready;
   $('collab-status').textContent=event?.action.type==='clear'?'Anotações apagadas para a turma.':!ready?(self.isTeacher?'Reconectando o quadro. Você pode preparar o rascunho em Ajeitar escrita e compartilhá-lo quando a conexão voltar.':'Conectando chat e quadro ao professor...'):allowed?'Chat conectado. Você pode escrever no quadro.':'Chat conectado. Aguarde o professor liberar o desenho no quadro.';
   const signature=state.chat.map(m=>m.id).join(',');
   if(chatRevision!==signature){
    chatRevision=signature;const log=$('chat-messages');const nearBottom=log.scrollHeight-log.scrollTop-log.clientHeight<70;
    log.replaceChildren();for(const message of state.chat){const item=document.createElement('div');item.className='chat-message'+(message.author===self.id?' mine':'');
     const meta=document.createElement('strong');meta.textContent=message.name+(message.isTeacher?' · Professor':'')+' · '+new Date(message.time).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
     const text=document.createElement('p');text.textContent=message.action.text;item.append(meta,text);log.append(item);
    }if(nearBottom)log.scrollTop=log.scrollHeight;
   }
  }});
 room.collaboration=model;
 const tool=$('board-tool'),textLabel=$('board-text').closest('label');
 const tidyOption=tool.querySelector('option[value="ink-ai"]');
 if(tidyOption){tidyOption.hidden=!self.isTeacher;tool.value=self.isTeacher?'ink-ai':'pen';}
 const showTextInput=()=>{zoom.drawMode();textLabel.hidden=tool.value!=='text';updateCanvasAccess();};
 tool.addEventListener('change',showTextInput);showTextInput();
 mathBoard=mountMathBoard(root,{submit:send});
 ink=mountInkTools({host:$('board-ink-tools'),canvas,tool,canWrite:canDraw,color:()=>$('board-color').value,width:()=>Number($('board-width').value),publish:send,
  getBoardInk:()=>model.ready&&self.isTeacher?previousBoardInk(model.state.board,self.id,canvas.width,canvas.height):[],
  recognize:self.isTeacher?recognize:undefined,onPreview:self.isTeacher?(action,phase)=>live?.publish(action,phase):undefined});
 sheets=mountSheets(root,{model,zipSync,render:renderSheet,readDraft:()=>ink.captureDraft(),go:index=>{
  if(drawing){drawing=false;pointerId=null;flush();}
  return send({type:'sheet',index});
 }});
 const off=room.onData({open:person=>model.open(person),message:(person,msg)=>model.receive(person,msg),close:person=>model.closed(person)});
 live=new RoomInkPreview(room,{clearRevision:()=>model.clearRevision,changed:()=>ink.paintRemote(live?.remote)});
 ink.paintRemote(live.remote);
 if(self.isTeacher&&generateCard)cardEditor=mountCardEditor(root,{tool,generate:generateCard,publish:send,ready:()=>model.ready&&!room.closed,drawMode:zoom.drawMode});
 if(self.isTeacher)cardControls=mountCardControls(root,{send,zoom,canvas,lastDeletion:()=>model.cardHistory.findLast(r=>r.op==='delete')});
 palette=mountBoardPalette(root,()=>ink.restyle());
 $('board-settings').hidden=!self.isTeacher;
 $('board-teacher').hidden=!self.isTeacher;$('board-clear').hidden=!self.isTeacher;
 $('chat-form').onsubmit=event=>{event.preventDefault();const input=$('chat-message');if(send({type:'chat',text:input.value.trim()}))input.value='';};
 $('board-permission').onchange=()=>send({type:'permission',allowed:$('board-permission').checked});
 $('board-undo').onclick=()=>{
  const undoDraft=$('board-ink-tools').querySelector('[data-ai="undo"]');
  if(tool.value==='ink-ai'&&undoDraft&&!undoDraft.disabled){undoDraft.click();return;}
  send({type:'undo'});
 };
 const clearButton=$('board-clear'),clearPrompt=$('board-clear-confirm');
 let clearForRoom=false;
 clearPrompt.hidden=true;clearButton.setAttribute('aria-expanded','false');
 const closeClear=()=>{clearPrompt.hidden=true;clearButton.setAttribute('aria-expanded','false');clearButton.focus();};
 clearButton.onclick=()=>{
  const opening=clearPrompt.hidden;clearPrompt.hidden=!opening;clearButton.setAttribute('aria-expanded',String(opening));
  if(opening){
   clearForRoom=model.ready;
   $('board-clear-question').textContent=clearForRoom?'Apagar as anotações da folha '+model.sheet+' para toda a turma? As outras folhas serão mantidas.':'Apagar o rascunho deste aparelho enquanto o quadro reconecta?';
   $('board-clear-apply').textContent=clearForRoom?'Apagar para todos':'Apagar rascunho local';
   $('board-clear-cancel').focus();
  }
 };
 $('board-clear-cancel').onclick=closeClear;
 clearPrompt.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();closeClear();}};
 $('board-clear-apply').onclick=()=>{
  if(!clearForRoom){clearDraft();paint(model.state);closeClear();error('Rascunho deste aparelho apagado.');return;}
  if(send({type:'clear'}))closeClear();
 };
 $('board-remove-paper').onclick=()=>{try{model.paper.replace(null);}catch(e){error(e.message);}};
 $('board-save').onclick=()=>{
  const fileName=model.sheetCount===1?'quadro-da-aula.png':'Quadro-folha-'+model.sheet+'.png';
  const image=root.ownerDocument.createElement('canvas');image.width=canvas.width;image.height=canvas.height;
  const output=image.getContext('2d');output.drawImage(canvas,0,0);
  for(const layer of canvas.parentElement.querySelectorAll('.ink-preview:not([hidden])'))output.drawImage(layer,0,0);
  image.toBlob(blob=>{if(!blob){error('Não foi possível salvar a imagem. Tente novamente.');return;}const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=fileName;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 };
 const coordinate=(event,box=canvas.getBoundingClientRect())=>{return [Math.max(0,Math.min(1,(event.clientX-box.left)/box.width)),Math.max(0,Math.min(1,(event.clientY-box.top)/box.height))];};
 const flush=()=>{if(!pending.length)return;const points=pending;pending=[];send({type:'draw',stroke,...strokeStyle,points});lastFlush=Date.now();};
 canvas.onpointerdown=event=>{
  if(event.button!==0||event.isPrimary===false||drawing||!model.ready||!self.isTeacher&&!model.state.allowed)return;
  const p=coordinate(event);
  if(['ink-ai','shape'].includes($('board-tool').value))return;
  if(cardEditor?.placeAt(p)){event.preventDefault();return;}
  if(mathBoard.placeAt(p)){event.preventDefault();return;}
  if($('board-tool').value==='text'){const text=$('board-text').value.trim();if(!text){error('Digite o texto do quadro e depois toque onde deseja colocá-lo.');return;}send({type:'text',text,position:p,color:$('board-color').value,width:Number($('board-width').value)});return;}
  event.preventDefault();pointerId=event.pointerId;canvas.setPointerCapture?.(pointerId);drawing=true;
  strokeStyle={color:tool.value==='eraser'?'#ffffff':$('board-color').value,width:Number($('board-width').value)};
  stroke=crypto.randomUUID();pending=[p];lastPoint=p;lastFlush=Date.now();
 };
 canvas.onpointermove=event=>{
  if(!drawing||pointerId!==event.pointerId)return;
  const box=canvas.getBoundingClientRect(),samples=event.getCoalescedEvents?.();
  if(!box.width||!box.height)return;
  // A short, speed-dependent filter keeps the pen near the pointer. The
  // eraser still follows the actual pointer and the last point is always kept.
  ctx.strokeStyle=strokeStyle.color;ctx.lineWidth=strokeStyle.width;ctx.beginPath();
  ctx.moveTo(lastPoint[0]*canvas.width,lastPoint[1]*canvas.height);
  for(const sample of samples?.length?samples:[event]){
   let p=coordinate(sample,box);
   const dx=p[0]-lastPoint[0],dy=p[1]-lastPoint[1],d=Math.hypot(dx*box.width,dy*box.height);
   if(d<.35)continue;
   if(strokeStyle.color!=='#ffffff'){
    const gain=Math.max(.32,1-1.35/d);
    p=[lastPoint[0]+dx*gain,lastPoint[1]+dy*gain];
   }
   pending.push(p);ctx.lineTo(p[0]*canvas.width,p[1]*canvas.height);lastPoint=p;
   if(pending.length>=60){ctx.stroke();flush();pending=[p];ctx.beginPath();ctx.moveTo(p[0]*canvas.width,p[1]*canvas.height);}
  }
  ctx.stroke();
  if(pending.length>1&&Date.now()-lastFlush>100){flush();pending=[lastPoint];}
 };
 const finish=event=>{
  if(!drawing||pointerId!==event.pointerId)return;
  if(event.type==='pointerup'){
   const end=coordinate(event);
   if(end[0]!==lastPoint[0]||end[1]!==lastPoint[1])pending.push(end);
  }
  drawing=false;pointerId=null;flush();
 };canvas.onpointerup=finish;canvas.onpointercancel=finish;canvas.onlostpointercapture=finish;
 model.notify();root.hidden=false;
 return ()=>{disposed=true;off();sheets.dispose();model.sheets.clear();model.clearSnapshotTimers();tool.removeEventListener('change',showTextInput);cardControls?.dispose();cardEditor?.dispose();zoom.dispose();reader.hidden=true;reader.open=false;reader.querySelector('div').replaceChildren();palette.dispose();ink.dispose();live.dispose();mathBoard.dispose();model.paper.incoming.clear();model.paper.value=null;paperImage=null;$('board-remove-paper').hidden=true;root.hidden=true;room.collaboration=null;canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=null;$('chat-messages').replaceChildren();$('chat-message').value='';$('board-text').value='';ctx.clearRect(0,0,canvas.width,canvas.height);};
}

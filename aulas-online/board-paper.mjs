// Each sheet can have its own cropped JPEG. The teacher coordinator orders replacements.
const prefix='data:image/jpeg;base64,';
const chunkSize=12000;
const maxLength=262144;
const sizeOK=n=>Number.isInteger(n)&&n>0&&n<=1280;
function validPaper(paper){
 if(!paper||!sizeOK(paper.width)||!sizeOK(paper.height)||typeof paper.dataUrl!=='string')return false;
 const data=paper.dataUrl.slice(prefix.length);
 return paper.dataUrl.startsWith(prefix)&&data.length<=maxLength&&data.length%4===0&&/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(data);
}

export class BoardPaper{
 constructor(model,changed){
  this.model=model;this.changed=changed;this.value=null;this.incoming=new Map();
 }
 transmit(id,paper){
  const send=payload=>this.model.send(id,{kind:'board-paper',sheet:this.model.sheet,epoch:this.model.clearRevision,...payload});
  if(!paper)return send({part:'empty'});
  const data=paper.dataUrl.slice(prefix.length);
  if(!send({part:'start',width:paper.width,height:paper.height,length:data.length}))return false;
  for(let offset=0;offset<data.length;offset+=chunkSize){
   if(!send({part:'chunk',offset,data:data.slice(offset,offset+chunkSize)}))return false;
  }
  return true;
 }
 replace(paper){
  const model=this.model;
  if(!model.self.isTeacher||!model.ready)throw Error('Aguarde a conexão do professor antes de compartilhar.');
  if(paper!==null&&!validPaper(paper))throw Error('Não foi possível preparar a imagem do quadro.');
  if(model.isCoordinator)this.adopt(paper);
  else if(!this.transmit(model.coordinatorId,paper))throw Error('Aguarde a reconexão com a sala e tente novamente.');
 }
 adopt(paper){
  this.value=paper;this.changed(paper);
  if(this.model.isCoordinator){
   for(const peer of this.model.peers())this.transmit(peer.id,paper);
  }
 }
 receive(person,msg){
  if(!person.isTeacher||(!this.model.isCoordinator&&person.id!==this.model.coordinatorId))return;
  if(msg.part==='empty'){this.incoming.delete(person.id);this.adopt(null);return;}
  if(msg.part==='start'){
   this.incoming.delete(person.id);
   if(sizeOK(msg.width)&&sizeOK(msg.height)&&Number.isInteger(msg.length)&&msg.length>=4&&msg.length<=maxLength)
    this.incoming.set(person.id,{width:msg.width,height:msg.height,length:msg.length,data:''});
   return;
  }
  const pending=this.incoming.get(person.id);
  if(msg.part!=='chunk'||!pending)return;
  if(msg.offset!==pending.data.length||typeof msg.data!=='string'||!msg.data.length||msg.data.length>chunkSize||msg.offset+msg.data.length>pending.length){
   this.incoming.delete(person.id);return;
  }
  pending.data+=msg.data;
  if(pending.data.length===pending.length){
   this.incoming.delete(person.id);
   const paper={width:pending.width,height:pending.height,dataUrl:prefix+pending.data};
   if(validPaper(paper))this.adopt(paper);
  }
 }
}

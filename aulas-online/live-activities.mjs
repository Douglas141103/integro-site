const scope='integro-live-activities-v1';
const kinds=['question','board'];
const kindNames={question:'Pergunta rápida',board:'Quadros individuais'};
const text=(value,max)=>typeof value==='string'&&value.length>0&&value.length<=max;
const counter=value=>Number.isSafeInteger(value)&&value>0&&value<1e12;
const validChoices=choices=>Array.isArray(choices)&&choices.length<=6&&choices.length!==1&&
 choices.every(choice=>text(choice,100)&&choice.trim()===choice)&&new Set(choices).size===choices.length;
function validActivity(kind,value){
 return value&&text(value.id,80)&&text(value.by,100)&&counter(value.version)&&typeof value.closed==='boolean'&&
  text(value.title,400)&&validChoices(value.choices)&&(kind==='question'||!value.choices.length);
}
function validWork(kind,activity,value){
 if(kind==='question')return text(value,1000)&&value.trim().length>0&&(!activity.choices.length||activity.choices.includes(value));
 return Array.isArray(value)&&value.length<=96&&value.every(stroke=>Array.isArray(stroke)&&stroke.length>0&&stroke.length<=128&&
  stroke.every(point=>Array.isArray(point)&&point.length===2&&point.every(n=>Number.isInteger(n)&&n>=0&&n<=1000)))&&JSON.stringify(value).length<=12000;
}

export class LiveActivities {
 constructor(room,changed=()=>{}){
  this.room=room;this.changed=changed;
  this.self={id:room.self.member_id,name:room.self.name,isTeacher:room.self.isTeacher===true};
  this.activities={question:null,board:null};
  this.work={question:new Map(),board:new Map()};
  this.limits=new Map();this.disposed=false;
  this.off=room.onData({
   open:person=>this.onOpen(person),
   message:(person,msg)=>this.receive(person,msg),
   close:person=>this.limits.delete(person.id)
  });
 }
 send(person,message){return !this.disposed&&this.room.sendData(person.id,{scope,...message});}
 broadcast(message,teachersOnly=false){
  let sent=false;
  for(const {person} of this.room.peers.values()){
   if(!teachersOnly||person.isTeacher===true)sent=this.send(person,message)||sent;
  }
  return sent;
 }
 onOpen(person){
  if(this.disposed)return;
  if(this.self.isTeacher)this.sendSnapshot(person);
  if(person.isTeacher===true){
   this.send(person,{type:'sync'});
   if(!this.self.isTeacher){
    for(const kind of kinds){
     const mine=this.work[kind].get(this.self.id),active=this.activities[kind];
     if(mine&&active&&!active.closed)this.send(person,{type:'work',kind,id:active.id,revision:mine.revision,value:mine.value});
    }
   }
  }
 }
 sendSnapshot(person){
  if(!this.self.isTeacher)return;
  for(const kind of kinds){
   const activity=this.activities[kind];if(!activity)continue;
   this.send(person,{type:'activity',kind,activity});
   for(const [id,item] of this.work[kind]){
    const teacher=person.isTeacher===true;
    if(!teacher&&id!==person.id)continue;
    this.send(person,{type:teacher?'private-work':'mine',kind,id:activity.id,member:{id,name:item.name},revision:item.revision,value:item.value});
   }
  }
 }
 install(kind,activity){
  const current=this.activities[kind];
  if(current&&(activity.version<current.version||(activity.version===current.version&&activity.by<=current.by)))return false;
  const different=!current||current.id!==activity.id;
  if(different)this.work[kind].clear();
  this.activities[kind]={id:activity.id,by:activity.by,version:activity.version,closed:activity.closed,title:activity.title,choices:[...activity.choices]};
  this.changed({kind,reason:different&&!activity.closed?'started':'activity'});return true;
 }
 open(kind,title,choices=[]){
  if(this.disposed||!this.self.isTeacher||!kinds.includes(kind))throw Error('Somente o professor pode abrir uma atividade.');
  if(this.activities[kind]&&!this.activities[kind].closed)throw Error('Encerre a atividade atual antes de iniciar outra.');
  const activity={id:crypto.randomUUID(),by:this.self.id,version:(this.activities[kind]?.version||0)+1,closed:false,title:String(title??'').trim(),choices};
  if(!validActivity(kind,activity))throw Error('Confira o enunciado. Para múltipla escolha, informe de 2 a 6 opções diferentes, com até 100 caracteres cada.');
  this.install(kind,activity);this.broadcast({type:'activity',kind,activity});
 }
 end(kind){
  const active=this.activities[kind];
  if(this.disposed||!this.self.isTeacher||!active||active.closed)throw Error('Nenhuma atividade aberta para encerrar.');
  const activity={...active,version:active.version+1,by:this.self.id,closed:true};
  this.install(kind,activity);this.broadcast({type:'activity',kind,activity});
 }
 keep(kind,member,revision,value){
  const records=this.work[kind],current=records.get(member.id);
  if(current?current.revision>=revision:records.size>=48)return false;
  records.set(member.id,{name:String(member.name||'Aluno').slice(0,160),revision,value:structuredClone(value)});
  this.changed({kind,reason:'work'});return true;
 }
 submit(kind,value){
  const active=this.activities[kind];
  if(this.disposed||this.self.isTeacher||!active||active.closed)throw Error('Aguarde o professor abrir a atividade.');
  if(!validWork(kind,active,value))throw Error(kind==='board'?'O quadro está cheio. Desfaça um traço ou limpe o quadro.':'Confira sua resposta antes de enviá-la.');
  const revision=(this.work[kind].get(this.self.id)?.revision||0)+1;
  if(!this.broadcast({type:'work',kind,id:active.id,revision,value},true))throw Error('O professor está desconectado. Tente novamente quando a chamada voltar.');
  this.keep(kind,this.self,revision,value);
 }
 answer(value){this.submit('question',typeof value==='string'?value.trim():value);}
 setBoard(strokes){this.submit('board',strokes);}
 withinLimit(person,sync){
  const now=Date.now();
  let bucket=this.limits.get(person.id);
  if(!bucket||now-bucket.at>10000){bucket={at:now,total:0,sync:0};this.limits.set(person.id,bucket);}
  bucket.total++;if(sync)bucket.sync++;
  return bucket.total<=240&&(!sync||bucket.sync<=4);
 }
 receive(person,msg){
  if(this.disposed||!msg||msg.scope!==scope||!this.withinLimit(person,msg.type==='sync'))return;
  if(msg.type==='sync'){if(this.self.isTeacher)this.sendSnapshot(person);return;}
  const kind=msg.kind;
  if(!kinds.includes(kind))return;
  if(msg.type==='activity'){
   if(person.isTeacher===true&&validActivity(kind,msg.activity))this.install(kind,msg.activity);
   return;
  }
  const active=this.activities[kind];
  if(!active||msg.id!==active.id||!counter(msg.revision)||!validWork(kind,active,msg.value))return;
  if(msg.type==='work'&&this.self.isTeacher&&person.isTeacher!==true&&!active.closed){
   if(this.keep(kind,person,msg.revision,msg.value)){
    this.broadcast({type:'private-work',kind,id:active.id,member:{id:person.id,name:person.name},revision:msg.revision,value:msg.value},true);
   }
  }else if(person.isTeacher===true&&msg.member&&text(msg.member.id,100)){
   const mirror=this.self.isTeacher&&msg.type==='private-work';
   const mine=!this.self.isTeacher&&msg.type==='mine'&&msg.member.id===this.self.id;
   if(mirror||mine)this.keep(kind,msg.member,msg.revision,msg.value);
  }
 }
 dispose(){
  if(this.disposed)return;
  this.disposed=true;this.off?.();this.limits.clear();
  for(const kind of kinds){this.work[kind].clear();this.activities[kind]=null;}
 }
}

const escaped=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

function createForm(kind,last){
 const question=kind==='question';
 const form=`<form class="live-activity-form" data-compose="${kind}">
  <label>${question?'Pergunta para a turma':'Orientação para o desenho'}<textarea name="prompt" rows="2" maxlength="400" required></textarea></label>
  ${question?`<label>Formato<select name="format"><option value="text">Resposta escrita</option><option value="choice">Múltipla escolha</option></select></label>
   <label data-choice-options hidden>Alternativas, uma por linha (2 a 6)<textarea name="choices" rows="3" maxlength="605"></textarea></label>`:''}
  <button type="submit">${question?'Publicar pergunta':'Abrir quadros individuais'}</button></form>`;
 return last?`<details class="live-next"><summary>${question?'Nova pergunta':'Nova proposta'}</summary>${form}</details>`:form;
}
function draw(canvas,strokes){
 const ctx=canvas.getContext('2d');
 if(!ctx)return;
 ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.strokeStyle='#173f38';ctx.lineWidth=3.5;ctx.lineJoin='round';ctx.lineCap='round';
 for(const stroke of strokes){
  ctx.beginPath();
  stroke.forEach(([x,y],i)=>ctx[i?'lineTo':'moveTo'](x*canvas.width/1000,y*canvas.height/1000));
  if(stroke.length===1)ctx.lineTo(stroke[0][0]*canvas.width/1000+.2,stroke[0][1]*canvas.height/1000);
  ctx.stroke();
 }
}
const canvasMarkup=editable=>`<canvas class="live-board" width="800" height="450" data-editable="${editable}" role="img" aria-label="${editable?'Seu quadro individual. Desenhe com mouse, caneta ou toque.':'Desenho individual do aluno'}"></canvas>`;

export function mountLiveActivities(root,room){
 const doc=root.ownerDocument,teacher=room.self.isTeacher===true;
 let model,disposed=false,stroke=null,selectedBoard='';
 const pending=[];
 root.classList.add('live-activities');
 root.innerHTML=`<div class="live-activity-tools">${kinds.map(kind=>`<section class="live-tool" data-tool="${kind}">
  <header class="live-tool-heading"><h3>${kindNames[kind]}</h3><span class="live-tool-state"></span></header>
  <div data-live-body></div><p class="live-activity-note" role="status"></p></section>`).join('')}</div>`;
 const card=kind=>root.querySelector(`[data-tool="${kind}"]`);
 const note=(kind,message)=>{card(kind).querySelector('.live-activity-note').textContent=message;};
 function refreshWork(kind){
  const group=card(kind),active=model.activities[kind],records=model.work[kind];
  if(!active)return;
  const mine=records.get(model.self.id);
  if(kind==='question'){
   if(!teacher){
    const submitted=group.querySelector('[data-submitted]');
    if(submitted)submitted.textContent=mine?'Sua resposta: '+mine.value:'';
    return;
   }
   const list=group.querySelector('.live-answer-list');
   list.replaceChildren();
   for(const answer of records.values()){
    const row=doc.createElement('li'),name=doc.createElement('strong'),value=doc.createElement('span');
    name.textContent=answer.name;value.textContent=answer.value;row.append(name,value);list.append(row);
   }
   const summary=group.querySelector('[data-results]');
   summary.textContent=records.size===1?'1 resposta recebida':records.size+' respostas recebidas';
   const tally=group.querySelector('[data-tally]');
   if(active.choices.length){
    const answers=Array.from(records.values());
    tally.replaceChildren(...active.choices.map(choice=>{
     const item=doc.createElement('li');item.textContent=choice+' · '+answers.filter(a=>a.value===choice).length;return item;
    }));
   }
   return;
  }
  const canvas=group.querySelector('canvas');
  if(!canvas)return;
  if(teacher){
   const select=group.querySelector('[data-board-student]');
   const before=select.value||selectedBoard;
   const opts=Array.from(records,([id,entry])=>{
    const option=doc.createElement('option');option.value=id;option.textContent=entry.name;return option;
   });
   select.replaceChildren(...opts);select.disabled=!opts.length;
   if(records.has(before))select.value=before;
   selectedBoard=select.value;
   canvas.hidden=!selectedBoard;group.querySelector('[data-board-wait]').hidden=!!selectedBoard;
   if(selectedBoard)draw(canvas,records.get(selectedBoard).value);
  }else{
   draw(canvas,mine?.value||[]);
   const undo=group.querySelector('[data-live-action="undo"]');
   const clear=group.querySelector('[data-live-action="clear"]');
   if(undo)undo.disabled=clear.disabled=!mine?.value.length;
  }
 }
 function render(kind){
  const group=card(kind),active=model.activities[kind],body=group.querySelector('[data-live-body]');
  const question=kind==='question';
  group.querySelector('.live-tool-state').textContent=!active?'':active.closed?'Encerrada':'Em andamento';
  note(kind,'');
  if(kind==='board')stroke=null;
  if(!active){
   body.innerHTML=teacher?createForm(kind,false):`<p class="live-muted">${question?'Aguarde a pergunta do professor.':'O professor abrirá os quadros quando for hora de desenhar.'}</p>`;
   return;
  }
  let content=`<p class="live-prompt">${escaped(active.title)}</p>`;
  if(question&&teacher){
   content+='<p data-results></p><ul data-tally></ul><ul class="live-answer-list"></ul>';
  }else if(question){
   if(!active.closed){
    const mine=model.work.question.get(model.self.id)?.value||'';
    const control=active.choices.length
     ?`<fieldset><legend>Escolha uma resposta</legend>${active.choices.map(choice=>`<label class="live-option"><input name="answer" type="radio" required ${mine===choice?'checked':''} value="${escaped(choice)}">${escaped(choice)}</label>`).join('')}</fieldset>`
     :`<label>Sua resposta<textarea name="answer" maxlength="1000" rows="2" required>${escaped(mine)}</textarea></label>`;
    content+=`<form class="live-activity-form" data-answer>${control}<button type="submit">Enviar ao professor</button></form>`;
   }
   content+='<p data-submitted></p>';
  }else if(teacher){
   content+=`<label>Quadro do aluno<select data-board-student aria-label="Escolher quadro individual"></select></label><p data-board-wait class="live-muted">Os desenhos aparecem aqui quando os alunos fizerem o primeiro traço.</p>${canvasMarkup(false)}`;
  }else{
   content+=canvasMarkup(!active.closed);
   if(!active.closed)content+=`<div class="live-board-tools"><button class="secondary" type="button" data-live-action="undo">Desfazer traço</button>
    <button class="secondary" type="button" data-live-action="clear" aria-expanded="false">Limpar meu quadro</button></div>
    <div data-confirm-clear role="group" aria-label="Confirmar limpeza do quadro individual" hidden><p>Apagar todos os traços do seu quadro?</p>
    <button type="button" data-live-action="confirm-clear">Apagar meus traços</button> <button type="button" class="secondary" data-live-action="cancel-clear">Cancelar</button></div>
    <p class="live-muted">Cada traço é enviado ao professor quando você solta a caneta ou o dedo.</p>`;
  }
  if(teacher)content+=active.closed?createForm(kind,true):`<div class="live-activity-actions"><button class="secondary" type="button" data-live-action="end">Encerrar ${question?'pergunta':'quadros'}</button></div>`;
  body.innerHTML=content;refreshWork(kind);
 }
 function changed(event){
  if(!model){pending.push(event);return;}
  if(disposed)return;
  if(event.reason==='work')refreshWork(event.kind);else render(event.kind);
  if(!teacher&&event.reason==='started'){
   root.dispatchEvent(new doc.defaultView.CustomEvent('class-activity-started',{bubbles:true,detail:{label:kindNames[event.kind]}}));
  }
 }
 model=new LiveActivities(room,changed);
 for(const kind of kinds)render(kind);
 for(const event of pending)if(event.reason==='started'&&model.activities[event.kind]&&!model.activities[event.kind].closed)changed(event);
 function run(kind,action){
  try{action();}catch(error){note(kind,error.message||'Não foi possível concluir. Tente novamente.');}
 }
 function submit(event){
  const form=event.target,kind=form.closest('[data-tool]').dataset.tool;
  event.preventDefault();
  run(kind,()=>{
   if(form.hasAttribute('data-compose')){
    const choices=form.elements.format?.value==='choice'?form.elements.choices.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean):[];
    if(form.elements.format?.value==='choice'&&choices.length<2)throw Error('Informe pelo menos duas alternativas.');
    model.open(kind,form.elements.prompt.value,choices);
   }else if(form.hasAttribute('data-answer')){
    model.answer(form.elements.answer.value);note(kind,'Resposta enviada ao professor.');
   }
  });
 }
 function change(event){
  const field=event.target;
  if(field.name==='format'){
   const options=field.form.querySelector('[data-choice-options]');options.hidden=field.value!=='choice';field.form.elements.choices.required=!options.hidden;
  }else if(field.matches('[data-board-student]')){selectedBoard=field.value;refreshWork('board');}
 }
 function click(event){
  const button=event.target.closest('[data-live-action]');if(!button)return;
  const kind=button.closest('[data-tool]').dataset.tool,action=button.dataset.liveAction;
  run(kind,()=>{
   if(action==='end'){model.end(kind);return;}
   const mine=model.work.board.get(model.self.id)?.value||[];
   if(action==='undo'){model.setBoard(mine.slice(0,-1));return;}
   const group=card(kind),prompt=group.querySelector('[data-confirm-clear]'),clear=group.querySelector('[data-live-action="clear"]');
   if(!prompt)return;
   if(action==='confirm-clear'){stroke=null;model.setBoard([]);note('board','Seus traços foram apagados.');}
   prompt.hidden=action!=='clear'||!prompt.hidden;
   clear.setAttribute('aria-expanded',String(!prompt.hidden));
   if(!prompt.hidden)prompt.querySelector('[data-live-action="cancel-clear"]').focus();
   else if(!clear.disabled)clear.focus();
  });
 }
 function point(canvas,event){
  const box=canvas.getBoundingClientRect();
  const clamp=n=>Math.round(Math.max(0,Math.min(1,n))*1000);
  return [clamp((event.clientX-box.left)/box.width),clamp((event.clientY-box.top)/box.height)];
 }
 function down(event){
  const canvas=event.target;
  if(!canvas.matches('canvas[data-editable="true"]')||event.button!==0||stroke)return;
  event.preventDefault();canvas.setPointerCapture?.(event.pointerId);
  stroke={canvas,id:event.pointerId,points:[point(canvas,event)]};
 }
 function move(event){
  if(stroke?.id!==event.pointerId)return;
  const next=point(stroke.canvas,event),points=stroke.points,last=points.at(-1);
  if(next[0]===last[0]&&next[1]===last[1])return;
  points.push(next);
  if(points.length>=128)stroke.points=points.filter((_,i)=>i%2===0||i===points.length-1);
  draw(stroke.canvas,[...(model.work.board.get(model.self.id)?.value||[]),stroke.points]);
 }
 function finish(event){
  if(stroke?.id!==event.pointerId)return;
  const points=stroke.points;stroke=null;
  run('board',()=>{model.setBoard([...(model.work.board.get(model.self.id)?.value||[]),points]);note('board','Traço enviado ao professor.');});
  refreshWork('board');
 }
 const handlers={submit,change,click,pointerdown:down,pointermove:move,pointerup:finish,pointercancel:finish,lostpointercapture:finish};
 for(const [type,handler] of Object.entries(handlers))root.addEventListener(type,handler);
 return ()=>{
  disposed=true;stroke=null;model.dispose();
  for(const [type,handler] of Object.entries(handlers))root.removeEventListener(type,handler);
  root.replaceChildren();root.classList.remove('live-activities');
 };
}

// Indicators are driven by translated output events. A selected language alone is not activity.
export function mountLanguageControls(root,room,bar,{languages,globe,assign}){
 const doc=root.ownerDocument,teacher=room.self.isTeacher,me=room.self.member_id;
 const list=root.querySelector('#participants-list'),pending=new Set(),errors=new Map();
 const tray=doc.createElement('div');tray.className='it-flags';bar.prepend(tray);
 const active=new Map();
 let cfg=null,disposed=false;
 function badge(code,out){
  const el=doc.createElement('b');el.className='it-live-lang';
  el.dataset.direction=out?'out':'in';el.dataset.language=code;
  el.title=(out?'Enviando tradução em ':'Recebendo tradução em ')+languages[code];
  el.setAttribute('aria-label',el.title);el.innerHTML=globe;
  el.append(code.toUpperCase(),out?'↑':'↓');return el;
 }
 function flags(){
  const groups=new Map();
  for(const a of active.values()){
   if(!a.node.isConnected){
    const tile=[...root.querySelectorAll('.video-tile[data-peer]')].find(e=>e.dataset.peer===a.id);
    tile?.append(a.node);
   }
   groups.set(a.code+String(a.out),a);
  }
  tray.replaceChildren(...[...groups.values()].map(a=>badge(a.code,a.out)));
 }
 function remove(key){
  const a=active.get(key);if(!a)return;
  clearTimeout(a.timer);a.node.remove();active.delete(key);flags();
 }
 function activity(id,code,out){
  const key=id+':'+out;
  if(!code){remove(key);return;}
  if(disposed||!cfg||!languages[code])return;
  let a=active.get(key);
  if(a?.code!==code){
   remove(key);
   a={id,out,code,node:badge(code,out)};
   active.set(key,a);flags();
  }
  clearTimeout(a.timer);
  a.timer=setTimeout(()=>remove(key),1200);
 }
 function fill(){
  if(!teacher||disposed)return;
  for(const row of list.querySelectorAll('[data-member]')){
   const id=row.dataset.member,peer=room.peers.get(id),person=peer?.person;
   let box=row.querySelector('.it-person');
   if(!cfg||!person||person.isTeacher){box?.remove();continue;}
   if(!box){
    box=doc.createElement('label');box.className='it-person';box.innerHTML='Idioma do aluno<select></select><small role="status"></small>';
    row.append(box);
   }
   const select=box.querySelector('select'),note=box.querySelector('small');
   const lang=cfg.choices[id],fixed=!!cfg.fixed?.[id],old=!(person.protocol>=5);
   const value=fixed?(lang||'original'):'free';
   const signature=JSON.stringify([cfg.epoch,cfg.lang,lang,fixed,old]);
   if(select.dataset.current!==signature){
    select.dataset.current=signature;
    select.setAttribute('aria-label','Idioma de '+person.name);
    select.replaceChildren(new Option('Aluno escolhe'+(!fixed&&lang?' · '+lang.toUpperCase():''),'free'),
     new Option('Original · '+cfg.lang.toUpperCase(),'original'));
    for(const [code,name] of Object.entries(languages))if(code!==cfg.lang)
     select.add(new Option(code.toUpperCase()+' · '+name,code));
   }
   if(!pending.has(id))select.value=value;
   select.disabled=old||pending.has(id);
   note.textContent=errors.get(id)||(old?'Peça ao aluno para atualizar a sala.':pending.has(id)?'Aplicando…':
    fixed?(lang?'Idioma definido pelo professor':'Áudio original definido pelo professor'):'O aluno pode trocar o idioma.');
  }
 }
 async function changed(event){
  const select=event.target.closest('.it-person select');
  if(!teacher||!select||!cfg||disposed)return;
  const id=select.closest('[data-member]').dataset.member;
  if(pending.has(id))return;
  const value=select.value,key=cfg.epoch;
  pending.add(id);errors.delete(id);fill();
  try{await assign(id,value==='free'?'release_language':'assign',languages[value]?value:'',key);}
  catch(e){if(cfg?.epoch===key)errors.set(id,e.message||'Tente novamente.');}
  finally{pending.delete(id);fill();}
 }
 const observer=new MutationObserver(fill);
 if(teacher){observer.observe(list,{childList:true});list.addEventListener('change',changed);}
 return {activity,sync(next){
  if(cfg?.epoch!==next?.epoch)errors.clear();
  for(const [key,a] of active){
   const student=teacher?a.id:me;
   if(!next||next.epoch!==cfg?.epoch||!room.peers.has(a.id)||next.choices[student]!==cfg?.choices[student]||
     (teacher!==a.out&&next.listenOnly?.[student]))remove(key);
  }
  cfg=next;fill();
 },dispose(){
  disposed=true;observer.disconnect();list.removeEventListener('change',changed);
  for(const key of active.keys())remove(key);
  list.querySelectorAll('.it-person').forEach(el=>el.remove());tray.remove();
 }};
}

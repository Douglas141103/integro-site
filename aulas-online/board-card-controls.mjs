import {cardScales} from './board-card.mjs?v=20261209-boxedit1';

export function mountCardControls(root,{send,zoom,canvas,lastDeletion}){
  const doc=root.ownerDocument,win=doc.defaultView,life=new win.AbortController(),ev={signal:life.signal};
  const page=root.querySelector('#board-page'),viewport=root.querySelector('#board-viewport');
  const layer=doc.createElement('div');layer.className='box-handles';page.append(layer);
  const panel=doc.createElement('section');panel.className='box-controls';panel.hidden=true;
  panel.setAttribute('aria-label','Opções dos boxes');
  panel.innerHTML=`<label>Editar box<select aria-label="Selecionar box"></select></label>
    <div class="box-actions" hidden>
      <div class="box-size" role="group" aria-label="Tamanho do box"><button type="button" data-cmd="smaller" aria-label="Diminuir box">−</button>
      <output aria-label="Tamanho do box"></output><button type="button" data-cmd="larger" aria-label="Aumentar box">+</button></div>
      <button type="button" data-cmd="move" aria-pressed="false">Mover box</button>
      <button type="button" data-cmd="copy">Duplicar</button><button type="button" data-cmd="delete">Excluir box</button>
    </div><p role="status"></p><button type="button" class="box-recover secondary" hidden>Recuperar box</button>`;
  viewport.before(panel);
  const list=panel.querySelector('select'),actions=panel.querySelector('.box-actions'),status=panel.querySelector('p');
  const cmd=k=>panel.querySelector('[data-cmd="'+k+'"]');
  const recover=panel.querySelector('.box-recover');
  let items=[],selected='',moving=false,drag=null,dragged='',connected=false,deletion;
  const handles=new Map();
  const current=()=>items.find(i=>i.entry.id===selected);
  function stopMove(){moving=false;page.classList.remove('box-placing');cmd('move').setAttribute('aria-pressed','false');}
  function paintControls(){
    const item=current();list.value=item?selected:'';list.disabled=!connected;
    actions.hidden=!item;panel.hidden=!items.length&&!deletion;
    recover.hidden=!deletion;recover.disabled=!connected;
    if(deletion)recover.textContent='Recuperar box: '+deletion.before.action.card.title;
    for(const [id,node] of handles){node.classList.toggle('box-active',id===selected);node.querySelector('button').disabled=!connected;}
    if(!item)return;
    const size=item.entry.action.cardScale??1;
    panel.querySelector('output').textContent=Math.round(size*100)+'%';
    for(const button of actions.querySelectorAll('button'))button.disabled=!connected;
    cmd('smaller').disabled=!connected||size===cardScales[0];cmd('larger').disabled=!connected||size===cardScales.at(-1);
  }
  function select(id){
    selected=id;stopMove();status.textContent='';paintControls();
  }
  function change(item,op,fields={}){
    if(!connected||!item)return false;
    return send({type:'card-change',op,target:item.entry.id,base:item.entry.editedRevision??item.entry.revision,...fields});
  }
  function position(e){
    const rect=canvas.getBoundingClientRect();
    return {x:(e.clientX-rect.left)/rect.width,y:(e.clientY-rect.top)/rect.height};
  }
  function clampAnchor(x,y,b){
    const mx=10/canvas.width,my=10/canvas.height;
    return [Math.max(mx,Math.min(1-b.w-mx,x)),Math.max(my,Math.min(1-b.h-my,y))];
  }
  function updateBox(node,b){
    node.style.left=b.x*100+'%';node.style.top=b.y*100+'%';
    node.style.width=b.w*100+'%';node.style.height=b.h*100+'%';
  }
  function update(next,ready){
    const deleted=lastDeletion();
    if(connected===ready&&deletion===deleted&&items.length===next.length&&next.every((x,i)=>items[i].entry===x.entry))return;
    if(deletion!==deleted)status.textContent='';
    connected=ready;deletion=deleted;
    const listChanged=items.length!==next.length||next.some((x,i)=>x.entry.id!==items[i]?.entry.id);
    items=next;
    if(!current()){selected='';stopMove();}
    if(!ready){drag=null;stopMove();}
    if(listChanged){
      const blank=doc.createElement('option');blank.value='';blank.textContent='Selecione um box';list.replaceChildren(blank);
    }
    for(const [id,node] of handles)if(!items.some(i=>i.entry.id===id)){node.remove();handles.delete(id);}
    items.forEach(({entry,bounds},i)=>{
      const name=(i+1)+'. '+entry.action.card.title;
      if(listChanged){const option=doc.createElement('option');option.value=entry.id;option.textContent=name;list.append(option);}
      let node=handles.get(entry.id);
      if(!node){
        node=doc.createElement('div');node.className='box-boundary';
        const button=doc.createElement('button');button.type='button';button.dataset.boxId=entry.id;button.textContent='⋯';
        node.append(button);layer.append(node);handles.set(entry.id,node);
      }
      const button=node.querySelector('button');button.setAttribute('aria-label','Opções do box '+name);button.title='Opções do box '+name;
      updateBox(node,bounds);
    });
    paintControls();
  }
  list.addEventListener('change',()=>select(list.value),ev);
  layer.addEventListener('click',e=>{
    const button=e.target.closest('button');if(!button||!connected)return;
    if(e.detail&&dragged===button.dataset.boxId){dragged='';select(button.dataset.boxId);return;}
    select(button.dataset.boxId);list.focus({preventScroll:true});panel.scrollIntoView({block:'nearest'});
  },ev);
  actions.addEventListener('click',e=>{
    const item=current(),action=e.target.closest('button')?.dataset.cmd;
    if(!connected||!item||!action)return;
    const {entry,bounds}=item;
    status.textContent='';
    if(action==='move'){
      if(moving){stopMove();return;}
      zoom.drawMode();moving=true;page.classList.add('box-placing');cmd('move').setAttribute('aria-pressed','true');
      status.textContent='Toque na folha para posicionar o canto superior esquerdo do box. Esc cancela.';
      viewport.focus({preventScroll:true});viewport.scrollIntoView({block:'nearest'});return;
    }
    stopMove();
    if(action==='delete'){
      change(item,'delete');
    }else if(action==='copy'){
      const offset=(n,length)=>n+length+.035>.99?n-.035:n+.035;
      const p=clampAnchor(offset(bounds.x,bounds.w),offset(bounds.y,bounds.h),bounds);
      send({...entry.action,centered:false,position:p});
    }else{
      const i=cardScales.indexOf(entry.action.cardScale??1),scale=cardScales[i+(action==='larger'?1:-1)];
      if(scale)change(item,'resize',{scale});
    }
  },ev);
  recover.addEventListener('click',()=>{
    if(deletion&&connected)send({type:'card-recover',target:deletion.before.id,change:deletion.change});
  },ev);
  viewport.addEventListener('pointerdown',e=>{
    if(!moving||!current()||!connected||e.button!==0||e.isPrimary===false)return;
    e.preventDefault();e.stopImmediatePropagation();
    const p=position(e),item=current();stopMove();status.textContent='';
    change(item,'move',{position:clampAnchor(p.x,p.y,item.bounds)});
  },{...ev,capture:true});
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&moving){stopMove();status.textContent='';cmd('move').focus();}},ev);
  root.querySelector('#board-tool').addEventListener('change',()=>{stopMove();status.textContent='';},ev);
  root.querySelector('#board-pan').addEventListener('click',()=>{stopMove();status.textContent='';},ev);
  // A drag changes the shared model only on release. A cancelled gesture leaves the box in place.
  layer.addEventListener('pointerdown',e=>{
    const button=e.target.closest('button'),item=items.find(i=>i.entry.id===button?.dataset.boxId);
    if(!item||!connected||e.button!==0||e.isPrimary===false)return;
    dragged='';const p=position(e);drag={item,button,id:e.pointerId,start:p,screenX:e.clientX,screenY:e.clientY};
    button.setPointerCapture(e.pointerId);
  },ev);
  layer.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    if(!drag.to&&Math.hypot(e.clientX-drag.screenX,e.clientY-drag.screenY)<5)return;
    const p=position(e),b=drag.item.bounds;
    drag.to=clampAnchor(b.x+p.x-drag.start.x,b.y+p.y-drag.start.y,b);
    updateBox(drag.button.parentElement,{...b,x:drag.to[0],y:drag.to[1]});
  },ev);
  function end(e){
    if(drag?.id!==e.pointerId)return;
    const d=drag;drag=null;
    const item=items.find(i=>i.entry.id===d.item.entry.id);
    if(!item)return;
    updateBox(d.button.parentElement,item.bounds);
    if(e.type==='pointerup'&&d.to&&item.entry===d.item.entry){dragged=item.entry.id;change(item,'move',{position:d.to});}
  }
  for(const t of ['pointerup','pointercancel','lostpointercapture'])layer.addEventListener(t,end,ev);
  return {update,dispose(){life.abort();stopMove();layer.remove();panel.remove();handles.clear();}};
}

import {mountRoomViewport} from './room-viewport.mjs?v=20261022-layout4';
// Tools preserve all media connections and keep the call controls available.
export function mountRoomPanels(roomElement){
 const nav=roomElement.querySelector('#room-shortcuts'),tools=roomElement.querySelector('#collaboration');
 const videos=roomElement.querySelector('#videos'),stage=roomElement.querySelector('#room-stage'),people=roomElement.querySelector('#participants-panel');
 const board=tools.querySelector('.board-panel'),chat=tools.querySelector('.chat-panel');
 const activities=roomElement.querySelector('#activities-panel'),alert=roomElement.querySelector('#activity-alert');
 const paper=roomElement.querySelector('#paper-panel');
 const buttons=[...nav.querySelectorAll('[data-room-panel]')];
 const chatButton=nav.querySelector('[data-room-panel="chat"]');
 const badge=roomElement.ownerDocument.createElement('span');
 badge.className='chat-unread';badge.hidden=true;badge.setAttribute('aria-hidden','true');
 chatButton.append(badge);
 const announcement=roomElement.ownerDocument.createElement('span');
 announcement.className='chat-announcement';announcement.setAttribute('role','status');
 nav.after(announcement);
 let unread=0;
 function clearUnread(){
  unread=0;badge.hidden=true;badge.textContent='';announcement.textContent='';
  chatButton.removeAttribute('aria-label');
 }
 function onIncomingChat(){
  if(stage.dataset.panel==='chat'&&!roomElement.ownerDocument.hidden)return;
  unread++;
  const label=unread===1?'1 mensagem não lida':unread+' mensagens não lidas';
  badge.textContent=unread>99?'99+':String(unread);badge.hidden=false;
  chatButton.setAttribute('aria-label','Chat, '+label);
  announcement.textContent='Chat da aula, '+label+'.';
 }
 function onVisibility(){
  if(stage.dataset.panel==='chat'&&!roomElement.ownerDocument.hidden)clearUnread();
 }
 function show(panel,focus=false){
  if(!['call','board','chat','people','activities','paper'].includes(panel))return;
  activities.hidden=panel!=='activities';
  if(panel==='activities')alert.hidden=true;
  tools.hidden=!['board','chat'].includes(panel);videos.hidden=false;people.hidden=panel!=='people';
  board.hidden=panel!=='board';chat.hidden=panel!=='chat';stage.dataset.panel=panel;
  const paperOpen=panel==='paper';
  if(paper.hidden===paperOpen){
   paper.hidden=!paperOpen;
   paper.dispatchEvent(new roomElement.ownerDocument.defaultView.Event('paper-visibility'));
  }
  if(panel==='chat')clearUnread();
  tools.classList.add('single-tool');
  buttons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.roomPanel===panel)));
  if(focus){const target=roomElement.querySelector({call:'#room-title',paper:'#paper-title',people:'#participants-title',board:'#board-title',chat:'#chat-title',activities:'#activities-title'}[panel]);target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}
 }
 const onClick=event=>{const button=event.target.closest('[data-room-panel]');if(button&&nav.contains(button))show(button.dataset.roomPanel,true);};
 const disposeViewport=mountRoomViewport(roomElement);
 const onActivity=event=>{
  if(stage.dataset.panel==='activities')return;
  alert.querySelector('span').textContent='O professor iniciou uma atividade: '+event.detail.label+'.';
  alert.hidden=false;
 };
 const openActivity=()=>show('activities',true);
 activities.addEventListener('class-activity-started',onActivity);
 alert.querySelector('button').addEventListener('click',openActivity);
 tools.addEventListener('room-chat-received',onIncomingChat);
 roomElement.ownerDocument.addEventListener('visibilitychange',onVisibility);
 nav.hidden=false;nav.addEventListener('click',onClick);show('call');
 return ()=>{
  disposeViewport();nav.removeEventListener('click',onClick);
  activities.removeEventListener('class-activity-started',onActivity);alert.querySelector('button').removeEventListener('click',openActivity);
  activities.hidden=true;alert.hidden=true;paper.hidden=true;
  tools.removeEventListener('room-chat-received',onIncomingChat);
  roomElement.ownerDocument.removeEventListener('visibilitychange',onVisibility);
  clearUnread();badge.remove();announcement.remove();
  nav.hidden=true;videos.hidden=false;board.hidden=false;chat.hidden=false;people.hidden=true;
  stage.dataset.panel='call';tools.classList.remove('single-tool');
 };
}

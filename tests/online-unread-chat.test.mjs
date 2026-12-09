import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {mountCollaboration} from '../aulas-online/collaboration.mjs';
import {mountRoomPanels} from '../aulas-online/room-panels.mjs';

const html=readFileSync(new URL('../aulas-online/index.html',import.meta.url),'utf8');

test('chat counts only incoming live messages outside the visible chat and resets on reentry',()=>{
 const dom=new JSDOM(html,{pretendToBeVisual:true});
 const doc=dom.window.document;
 globalThis.document=doc;
 dom.window.HTMLCanvasElement.prototype.getContext=()=>({fillRect(){},clearRect(){}});
 const root=doc.querySelector('#classroom'),tools=root.querySelector('#collaboration');
 const teacher={id:'teacher',name:'Professora',isTeacher:true};
 const room={
  self:{member_id:'student',name:'Aluno',coordinator_id:teacher.id},
  peers:new Map([[teacher.id,{person:teacher}]]),sendData:()=>true,onData:()=>()=>{}
 };
 const message=(id,revision,author=teacher.id)=>({
  id,revision,author,name:author,time:Date.now(),action:{type:'chat',text:id}
 });
 const disposeCollaboration=mountCollaboration(tools,room);
 const disposePanels=mountRoomPanels(root);
 const chatButton=root.querySelector('[data-room-panel="chat"]');
 const badge=chatButton.querySelector('.chat-unread');
 const receive=msg=>room.collaboration.receive(teacher,msg);
 const deliver=event=>receive({kind:'event',event});
 try{
  receive({kind:'begin',revision:1,allowed:false});
  receive({kind:'chat-item',item:message('histórico',1)});
  receive({kind:'ready'});
  assert.equal(badge.hidden,true);

  root.querySelector('[data-room-panel="board"]').click();
  const first=message('dúvida',2);
  deliver(first);deliver(first);
  deliver(message('minha resposta',3,room.self.member_id));
  assert.equal(badge.textContent,'1');
  assert.equal(chatButton.getAttribute('aria-label'),'Chat, 1 mensagem não lida');
  deliver(message('outra dúvida',4));
  assert.equal(badge.textContent,'2');
  assert.equal(root.querySelector('.chat-announcement').textContent,'Chat da aula, 2 mensagens não lidas.');
  assert.equal(root.querySelector('#room-stage').dataset.panel,'board');

  chatButton.click();
  assert.equal(badge.hidden,true);
  deliver(message('mensagem visível',5));
  assert.equal(badge.hidden,true);
  let hidden=true;
  Object.defineProperty(doc,'hidden',{configurable:true,get:()=>hidden});
  deliver(message('outra aba do navegador',6));
  assert.equal(badge.hidden,false);
  hidden=false;doc.dispatchEvent(new dom.window.Event('visibilitychange'));
  assert.equal(badge.hidden,true);

  root.querySelector('[data-room-panel="people"]').click();
  deliver(message('até mais',7));
  assert.equal(badge.textContent,'1');
  disposePanels();disposeCollaboration();
  assert.equal(chatButton.querySelector('.chat-unread'),null);
  assert.equal(chatButton.hasAttribute('aria-label'),false);
  const closeNewPanels=mountRoomPanels(root);
  assert.equal(chatButton.querySelector('.chat-unread').hidden,true);
  closeNewPanels();
 }finally{
  delete globalThis.document;
  dom.window.close();
 }
});

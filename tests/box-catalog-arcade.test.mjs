import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const read=name=>readFileSync(new URL('../integro-box/'+name,import.meta.url),'utf8');
const script=read('catalog.js');
function fixture(t){
 const {window:w}=new JSDOM(read('jogar.html'),{url:'https://example.test/',runScripts:'outside-only'});
 t.after(()=>w.close());
 const d=w.document,$=s=>d.querySelector(s);
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;};
 for(const [,id] of script.matchAll(/^ \['[^']+','[^']+','#(play\w+)/gm)){
  if(!d.getElementById(id))$('#lobby .cards').insertAdjacentHTML('beforeend','<article class="card"><button id="'+id+'"></button></article>');
 }
 for(const id of ['boxChat','boxOnline']){
  d.body.insertAdjacentHTML('beforeend','<button id="'+id+'Toggle"></button><aside hidden id="'+id+'Panel"></aside>');
  const panel=d.getElementById(id+'Panel');
  d.getElementById(id+'Toggle').onclick=()=>{panel.hidden=!panel.hidden};
 }
 $('#boxChatToggle').innerHTML='<span id="boxChatUnread" hidden>2</span>';
 w.BoxStorage=w.localStorage;
 w.eval(script);
 return {w,d,$};
}
test('all games are reachable, filtering by genre and unaccented search compose, saving keeps the original button',t=>{
 const {w,$,d}=fixture(t);
 assert.equal(w.BoxCatalog.games.length,27);
 const visible=()=>d.querySelectorAll('.catalog-card:not([hidden])').length;
 assert.equal(visible(),27);
 $('.catalog-choose').click();assert($('.catalog-chooser').open);
 $('.catalog-filter[data-category="Aventura"]').click();assert.equal(visible(),6);
 const input=$('.catalog-search');
 input.value='tubarao';input.dispatchEvent(new w.Event('input'));assert.equal(visible(),1);
 const shark=$('#playShark');let played=0;shark.onclick=()=>played++;
 $('.catalog-card:not([hidden]) .catalog-favorite').click();
 $('.catalog-dock [data-category="Favoritos"]').click();
 assert.equal(input.value,'');assert.equal(visible(),1);assert.equal($('#playShark'),shark);
 $('.catalog-card:not([hidden]) .catalog-cover').click();assert.equal(played,1);
 assert.equal(w.localStorage.getItem('catalog-recent-v1'),'["shark"]');
 $('.catalog-card:not([hidden]) .catalog-favorite').click();assert.equal(visible(),0);assert(!$('.catalog-empty').hidden);
 $('.catalog-reset').click();assert.equal(visible(),27);$('.catalog-recent-game').click();assert.equal(played,2);
});
test('draw opens details, redraw changes game and only play records a recent game',t=>{
 const {w,$}=fixture(t);
 $('.catalog-draw').click();assert($('.catalog-game-info').open);
 const first=$('#catalog-game-title').textContent;
 $('.catalog-redraw').click();assert.notEqual($('#catalog-game-title').textContent,first);
 assert.equal(w.localStorage.getItem('catalog-recent-v1'),null);
 $('.catalog-dialog-body .catalog-play').click();
 assert(!$('.catalog-game-info').open);assert.equal(JSON.parse(w.localStorage.getItem('catalog-recent-v1')).length,1);
});
test('navigation mirrors unread counts and closes the previous social panel',async t=>{
 const {$}=fixture(t);
 $('#boxChatUnread').hidden=false;await Promise.resolve();
 assert.equal($('.catalog-tab[aria-controls="boxChatPanel"] b').textContent,'2');
 $('.catalog-tab[aria-controls="boxChatPanel"]').click();assert(!$('#boxChatPanel').hidden);
 $('.catalog-tab[aria-controls="boxOnlinePanel"]').click();assert($('#boxChatPanel').hidden);assert(!$('#boxOnlinePanel').hidden);
 $('#playShark').click();assert($('#boxOnlinePanel').hidden);
});

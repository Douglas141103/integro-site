(()=>{
'use strict';
const lobby=document.getElementById('lobby');
if(!lobby||lobby.dataset.catalogReady)return;
const games=[
 ['o-cubo','O Cubo','#playCubo','Desafios','Cruze as seis faces de um cubo 3D, pegue os cristais e encontre o portal. São 60 fases, um desafio diário e uma corrida contra o tempo.'],
 ['acertei','Acertei ou Chutei?','#playAcertei','Desafios','Gire a caixa em 3D e dê seu palpite em 80 rodadas. Quantas peças há lá dentro?'],
 ['cruzagrama','Cruzagrama','#playCruzagrama','Desafios','Arraste blocos de letras e cruze palavras em 60 fases de conhecimentos gerais, história e geografia.'],
 ['lume-dash','Lume Dash','#playLume','Aventura','Deslize por 60 labirintos, colete cristais e escape da serpente de rubi.'],
 ['cristais-mundo','A Aventura dos Cristais · O Mundo','#playCristais','Aventura','Dê a volta ao mundo com Lumi e festeje em Parintins. Encontre os três fragmentos de cada cidade e complete seu passaporte.'],
 ['turbo-3d','Turbo 3D · Grande Prêmio','#playTurbo','Corrida','Dispute 12 corridas ou explore a Cidade Costeira. Desça do carro, caminhe entre os moradores e encontre missões no mapa.'],
 ['damas-duelo','Damas 3D · Duelo das Rainhas','#playDamas','Desafios','Jogue contra o computador ou em dupla no mesmo aparelho. Capture na diagonal e transforme suas peças em rainhas.'],
 ['xadrez','Xadrez · Reinos em Duelo','#playXadrez','Desafios','Xadrez 3D com peças cartoon e seis duelos animados. Jogue contra o computador ou com outra pessoa no mesmo aparelho.'],
 ['engole-engole','Engole Engole','#playEngole','Ação','Engula objetos da cidade, cresça e dispute partidas solo ou salas para até 8 pessoas.'],
 ['dino-expedicao','Dino Expedição','#playDino','Corrida','Dinossauro de pixel: pule obstáculos em seis fases, recolha âmbares e dispute o ranking geral.'],
 ['descubra','Descubra!','#playDescubra','Desafios','Mistério na nave Integro! Tarefas, sabotagens e votação. Solo com bots ou salas online.'],
 ['tower','TOWER','#playTower','Criatividade','Construa torres, resolva 24 desafios de lógica e teste sua estrutura com gravidade e vento.'],
 ['shark','Shark','#playShark','Aventura','Um oceano 3D cartoon: coma peixes menores, cresça, explore seis regiões e equipe seu tubarão.'],
 ['integro-rush','Integro Rush','#playRush','Corrida','15 expedições 3D, cinco mundos e 24 acessórios. Pule, deslize e explore.'],
 ['bounce-tegro','Bounce Tegro','#playBounce','Aventura','Role, pule e explore 20 fases em cinco mundos.'],
 ['pegue-o-ovo','Pegue o Ovo','#playEggGame','Corrida','Explore 23 pistas, pegue os ovos e leve ao curral. Desvie dos poderes das criaturas pelo caminho!'],
 ['meu-bairro','Meu Bairro','#playDollGame','Criatividade','Uma casa, lojas e muitas histórias para viver.'],
 ['fruit-box','Fruit Box','#playFruitGame','Aventura','Explore 20 ilhas, enfrente guardiões e descubra frutas.'],
 ['integrocraft','IntegroCraft','#playCraft','Criatividade','Explore, fabrique e construa o seu mundo.'],
 ['gosnake','GoSnake','#playGoSnake','Desafios','Frutas, túneis e poderes em 15 arenas.'],
 ['fuitcort','FuitCort','#playFuitCort','Desafios','Corte frutas e conquiste novos equipamentos.'],
 ['interball','InterBall','#playInterBall','Desafios','Mire a bolinha e quebre todos os blocos.'],
 ['interdance','InterDance','#playInterDance, #playInterDace','Música','Entre no ritmo e desafie os chefes.'],
 ['rua-das-descobertas','Rua das Descobertas','#playStreetGame','Aventura','Procure objetos e resolva pequenas contas.'],
 ['torre-da-matematica','Torre da Matemática','[data-game="math"]','Desafios','Suba a torre com o poder dos números.'],
 ['ponte-das-palavras','Ponte das Palavras','[data-game="words"]','Desafios','Brinque com as letras e forme palavras.'],
 ['rota-do-robo','Rota do Robô','[data-game="robot"]','Desafios','Programe 12 missões pelo jardim, cânion e estação lunar.'],
 ['memoria-em-ingles','Memória em Inglês','[data-game="memory"]','Desafios','Encontre os pares e descubra palavras em inglês.']
].map(([id,name,selector,category,short])=>{const play=lobby.querySelector(selector);return {id,name,category,short,play,card:play?.closest('.card')};}).filter(g=>g.card);
if(!games.length)return;
const asset=id=>(id==='pegue-o-ovo'?'./assets/catalog-v1/pegue-o-ovo.webp?v=20261103-original1':window.BoxCatalogAssets?.[id])||(id==='rota-do-robo'?'./assets/robot-route.svg?v=20261017-robot1':`./assets/catalog-v1/${id}.webp`);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
const btn=(cls,label,fn)=>{const b=el('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
const read=k=>{try{const a=JSON.parse((window.BoxStorage||localStorage).getItem(k)||'[]');return Array.isArray(a)?a.filter(id=>games.some(g=>g.id===id)):[];}catch{return [];}};
const save=(k,a)=>{try{(window.BoxStorage||localStorage).setItem(k,JSON.stringify(a));}catch{}};
let favorites=new Set(read('catalog-favorites-v1')),recent=read('catalog-recent-v1').slice(0,3),category='Todos',query='';
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const cover=(g,lazy=true)=>{const img=el('img');img.dataset.boxCover=g.id;img.src=asset(g.id);img.alt=g.name;img.width=1536;img.height=1024;img.loading=lazy?'lazy':'eager';img.decoding='async';return img;};
const launch=g=>g.play.click();
const paths={
 games:'M8 6h8c3 0 4 2 5 6l1 5c.4 3-3 4-5 1l-2-3H9l-2 3c-2 3-5.4 2-5-1l1-5c1-4 2-6 5-6ZM6 11h4M8 9v4m7-1h.1M18 10h.1',
 star:'M12 2.5 15 9l7 .7-5.2 4.9 1.5 7-6.3-3.5-6.3 3.5 1.5-7L2 9.7 9 9Z',
 dice:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM8 8h.1M16 8h.1M8 16h.1M16 16h.1M12 12h.1',
 chat:'M21.5 11.5c0 5-4.1 8.8-9.5 8.8-1.7 0-3.1-.3-4.5-1L2 21l1.7-5a8 8 0 0 1-1.2-4.5C2.5 6.7 6.6 3 12 3s9.5 3.7 9.5 8.5ZM8 12h.1M12 12h.1M16 12h.1',
 rooms:'M2 20v-2q0-4 5-4h4q5 0 5 4v2M9 3a4 4 0 1 0 .01 8A4 4 0 0 0 9 3Zm7 1a3.5 3.5 0 0 1 0 7m2 3q4 0 4 4v2',
 profile:'M4 21v-2q0-5 8-5t8 5v2M12 3a4 4 0 1 0 .01 8A4 4 0 0 0 12 3Z',
 play:'M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z',
 search:'M10.5 3a7.5 7.5 0 1 0 .01 15A7.5 7.5 0 0 0 10.5 3ZM16 16l5 5',
 filters:'M3 7h3m6 0h9M3 17h9m6 0h3M9 4a3 3 0 1 0 .01 6A3 3 0 0 0 9 4ZM15 14a3 3 0 1 0 .01 6A3 3 0 0 0 15 14Z',
 recent:'M3 5v6h6M3 11a9 9 0 1 1 2 7m7-11v5l3 2',
 info:'M12 2.5a9.5 9.5 0 1 0 .01 19A9.5 9.5 0 0 0 12 2.5ZM12 11v5m0-9v.1'
};
function icon(key){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','cat-icon cat-'+key);
 const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',paths[key]);svg.append(p);return svg;
}
function action(cls,key,label,fn){
 const b=btn(cls,'',fn);b.append(icon(key),el('span','',label));return b;
}
function dialogFor(cls){
 const d=el('dialog','catalog-dialog '+cls);
 d.innerHTML='<form method="dialog"><button class="catalog-close" aria-label="Fechar">×</button></form>';
 d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});
 document.body.append(d);return d;
}
const dialog=dialogFor('catalog-game-info'),sheet=el('div','catalog-dialog-body');
dialog.setAttribute('aria-labelledby','catalog-game-title');dialog.append(sheet);
function details(g,random=false){
 const title=el('h2','',g.name);title.id='catalog-game-title';
 sheet.replaceChildren(cover(g,false),el('small','catalog-kicker',g.category),title,el('p','',g.description||g.short),
 action('catalog-play','play','Jogar agora',()=>{dialog.close();launch(g);}));
 if(random&&games.length>1)sheet.append(action('catalog-redraw','dice','Sortear outro',()=>draw(g)));
 if(!dialog.open)dialog.showModal();
 else {dialog.scrollTop=0;sheet.querySelector('.catalog-redraw').focus({preventScroll:true});}
}
function draw(previous){
 const pool=games.filter(g=>g!==previous);
 details(pool[Math.floor(Math.random()*pool.length)],true);
}
const grid=el('div','catalog-grid');
for(const g of games){
 g.description=g.card.querySelector('.card-body p')?.textContent;
 const card=el('article','catalog-card');card.dataset.catalogGame=g.id;
 const art=btn('catalog-cover','',()=>launch(g));art.setAttribute('aria-label','Jogar '+g.name);art.append(cover(g,grid.childElementCount>=4));
 const fav=btn('catalog-favorite','',()=>{
  favorites.has(g.id)?favorites.delete(g.id):favorites.add(g.id);
  save('catalog-favorites-v1',[...favorites]);syncFavorites();filter();
  if(card.hidden)(grid.querySelector('article:not([hidden]) .catalog-favorite')||empty.querySelector('button')).focus();
 });
 fav.append(icon('star'));g.favorite=fav;
 const body=el('div','catalog-card-body'),label=el('h3'),info=btn('catalog-detail','',()=>details(g));
 info.setAttribute('aria-label','Detalhes · '+g.name);info.setAttribute('aria-haspopup','dialog');
 info.append(el('span','',g.name),icon('info'));label.append(info);
 const actions=el('div','catalog-card-actions');
 // Preserve the original element and all installed game handlers.
 g.play.className='catalog-play';g.play.replaceChildren(icon('play'),el('span','','Jogar'));g.play.setAttribute('aria-label','Jogar '+g.name);
 g.play.addEventListener('click',()=>{
  recent=[g.id,...recent.filter(id=>id!==g.id)].slice(0,3);
  save('catalog-recent-v1',recent);renderRecent();closePanels();
 },true);
 actions.append(g.play,fav);body.append(el('small','catalog-category',g.category),label,actions);
 card.append(art,body);grid.append(card);g.catalogCard=card;
}
function syncFavorites(){
 games.forEach(g=>{
  const on=favorites.has(g.id);
  g.favorite.setAttribute('aria-pressed',String(on));g.favorite.setAttribute('aria-label',(on?'Remover dos favoritos: ':'Favoritar: ')+g.name);
 });
}
const welcome=el('div','catalog-welcome'),hero=el('section','catalog-feature');
const heading=el('h1','','Vamos jogar?'),surprise=action('catalog-draw','dice','Sortear jogo',()=>draw());
surprise.setAttribute('aria-haspopup','dialog');hero.append(heading,surprise);
const recentSection=el('section','catalog-recent');recentSection.setAttribute('aria-label','Continuar jogando');
welcome.append(hero,recentSection);
function renderRecent(){
 recentSection.replaceChildren();recentSection.hidden=!recent.length;welcome.classList.toggle('with-recent',!!recent.length);
 if(!recent.length)return;
 const title=el('h2','','Continuar jogando');title.prepend(icon('recent'));recentSection.append(title);
 const row=el('div','catalog-recent-row');
 for(const id of recent){
  const g=games.find(g=>g.id===id),b=btn('catalog-recent-game','',()=>launch(g));
  b.setAttribute('aria-label','Jogar '+g.name);b.append(cover(g,false),el('span','',g.name),icon('play'));row.append(b);
 }
 recentSection.append(row);
}
const intro=el('div','catalog-intro'),searchBox=el('label','catalog-field'),search=el('input','catalog-search');
search.type='search';search.placeholder='Buscar um jogo…';search.setAttribute('aria-label','Buscar um jogo');
search.addEventListener('input',()=>{query=norm(search.value.trim());filter();});searchBox.append(icon('search'),search);
const titleRow=el('div','catalog-section-title'),title=el('h2'),count=el('span','catalog-count');
count.setAttribute('role','status');titleRow.append(title,count);
const chooser=dialogFor('catalog-chooser'),filterTitle=el('h2','','Categorias');
filterTitle.id='catalog-category-title';chooser.setAttribute('aria-labelledby',filterTitle.id);
const filters=el('nav','catalog-filters');filters.setAttribute('aria-label','Categorias de jogos');
for(const cat of ['Todos','Aventura','Criatividade','Corrida','Música','Ação','Desafios']){
 const n=games.filter(g=>cat==='Todos'||g.category===cat).length;
 if(!n)continue;
 const b=btn('catalog-filter','',()=>{category=cat;chooser.close();filter();});
 b.append(el('span','',cat),el('b','',String(n)));b.dataset.category=cat;filters.append(b);
}
chooser.append(filterTitle,filters);
const choose=action('catalog-choose','filters','Categorias',()=>chooser.showModal());
choose.setAttribute('aria-haspopup','dialog');intro.append(titleRow,searchBox,choose);
const empty=el('div','catalog-empty'),emptyTitle=el('h3'),hint=el('p');
empty.append(emptyTitle,hint,btn('catalog-reset','Ver todos os jogos',()=>selectTab('Todos')));
const dock=el('nav','catalog-dock');dock.setAttribute('aria-label','Integro Box');
const all=action('catalog-tab','games','Jogos',()=>selectTab('Todos')),saved=action('catalog-tab','star','Favoritos',()=>selectTab('Favoritos'));
saved.dataset.category='Favoritos';dock.append(all,saved);
const panels=[];
function closePanels(except){for(const {toggle,panel} of panels)if(panel!==except&&!panel.hidden)toggle.click();}
function connectPanel(id,key,label){
 const toggle=document.getElementById(id+'Toggle'),panel=document.getElementById(id+'Panel');
 if(!toggle||!panel)return;
 const button=action('catalog-tab',key,label,()=>{
  closePanels(panel);toggle.click();
  if(!panel.hidden)document.getElementById(id+'Close')?.focus({preventScroll:true});
 });
 dock.append(button);panels.push({toggle,panel});
 button.setAttribute('aria-controls',panel.id);
 const flag=el('b','catalog-badge');button.append(flag);
 const sync=()=>{
  button.setAttribute('aria-expanded',String(!panel.hidden));
  const unread=document.getElementById('boxChatUnread');
  const value=key==='rooms'?(toggle.textContent.match(/\d+\s*\/\s*4/)?.[0]||''):(unread&&!unread.hidden?unread.textContent:'');
  flag.hidden=!value;flag.textContent=value;
 };
 new MutationObserver(sync).observe(toggle,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','aria-expanded']});
 new MutationObserver(sync).observe(panel,{attributes:true,attributeFilter:['hidden']});sync();
 panel.addEventListener('keydown',e=>{if(e.key==='Escape')setTimeout(()=>button.focus({preventScroll:true}),0);});
}
connectPanel('boxOnline','rooms','Salas');connectPanel('boxChat','chat','Chat');
function selectTab(tab){
 closePanels();category=tab;query='';search.value='';filter();
 document.scrollingElement?.scrollTo?.(0,0);
}
function filter(){
 let n=0;
 for(const g of games){
  const match=(category==='Todos'||category==='Favoritos'&&favorites.has(g.id)||g.category===category)&&(!query||norm(g.name+' '+g.category+' '+g.short+' '+(window.BoxI18n?.t(g.name)||'')+' '+(window.BoxI18n?.t(g.category)||'')+' '+(window.BoxI18n?.t(g.short)||'')).includes(query));
  g.catalogCard.hidden=!match;if(match)n++;
 }
 welcome.hidden=!!query||category!=='Todos';
 title.textContent=category==='Todos'?(query?'Resultados':'Explore os jogos'):category;
 count.textContent=String(n);count.setAttribute('aria-label',n+' '+(n===1?'jogo':'jogos'));
 const favorite=category==='Favoritos';
 saved.setAttribute('aria-pressed',String(favorite));all.setAttribute('aria-pressed',String(!favorite));
 choose.hidden=favorite;choose.classList.toggle('is-filtered',category!=='Todos');
 filters.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===category)));
 empty.hidden=!!n;
 emptyTitle.textContent=favorite&&!query?'Você ainda não tem favoritos.':'Nenhum jogo encontrado.';
 hint.textContent=favorite&&!query?'Toque na estrela de um jogo para guardá-lo aqui.':'Tente outro nome ou veja todos os jogos.';
}
const legacy=el('div','catalog-legacy');legacy.hidden=true;legacy.inert=true;legacy.append(...lobby.childNodes);
lobby.replaceChildren(welcome,intro,grid,empty,legacy);
lobby.dataset.catalogReady='true';document.body.classList.add('catalog-enabled');syncFavorites();renderRecent();filter();
const head=document.querySelector('body > header .head');
if(head){const brand=head.querySelector('.brand-logo');if(brand){brand.src='./assets/abertura/integro-box.webp';brand.alt='Integro Box';brand.width=156;brand.height=104;}const home=head.querySelector('#brandHome');if(home)home.setAttribute('aria-label','Integro Box — menu de jogos');
 if(!head.querySelector('.box-player')){const profile=el('div','catalog-local-profile','Meu espaço');profile.append(el('small','','Neste aparelho'));head.append(profile);}
 const account=el('dialog','catalog-dialog catalog-account');account.id='boxAccountDialog';account.setAttribute('aria-labelledby','boxAccountTitle');
 account.innerHTML='<form method="dialog"><button class="catalog-close" aria-label="Fechar conta">×</button></form><small class="catalog-kicker">SEU ESPAÇO</small><h2 id="boxAccountTitle">Conta e informações</h2><div class="catalog-account-profile"></div><div class="catalog-account-links"></div><details class="catalog-privacy"><summary>Privacidade e acompanhamento</summary></details>';
 const accountProfile=account.querySelector('.catalog-account-profile'),student=document.getElementById('boxStudentSelect');
 if(student){const label=el('label','','Quem está jogando?');label.htmlFor=student.id;accountProfile.append(label,student);}
 const links=account.querySelector('.catalog-account-links'),original=document.querySelector('.box-account');if(original)links.append(original);
 const notice=document.getElementById('boxUsageNotice');if(notice){notice.removeAttribute('style');account.querySelector('.catalog-privacy').append(notice);}
 const help=document.getElementById('helpBtn');if(help)links.append(btn('catalog-detail','Como jogar',()=>{account.close();help.click();}));
 account.addEventListener('click',e=>{if(e.target===account){const r=account.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)account.close();}});
 document.body.append(account);const accountButton=btn('catalog-settings','Conta',()=>account.showModal());accountButton.setAttribute('aria-label','Conta e informações');accountButton.setAttribute('aria-haspopup','dialog');accountButton.setAttribute('aria-controls',account.id);accountButton.prepend(icon('profile'));head.append(accountButton);head.querySelector('#brandHome')?.after(dock);}

window.addEventListener('box-language-change',filter);
window.BoxCatalog={games:games.map(g=>g.id)};
})();

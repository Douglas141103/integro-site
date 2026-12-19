import {CAGE_ICON} from './cages.mjs';
import {REGIONS,SHOP,MISSIONS,needXP,priceFor,regionAt} from './rules.mjs';
const paths={
 back:'M20 12H4m7-7-7 7 7 7',full:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
 sound:'M3 9h4l6-5v16l-6-5H3zM16 9q3 3 0 6m3-9q6 6 0 12',mute:'M3 9h4l6-5v16l-6-5H3zM16 10l5 5m0-5-5 5',
 shop:'M4 8h16l1 13H3zM8 10V7a4 4 0 0 1 8 0v3',
 map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17',
 missions:'M7 4h10v6a5 5 0 0 1-10 0zM7 6H3q0 6 5 6m9-6h4q0 6-5 6m-4 4v5m-4 0h8',
 help:'M12 22a10 10 0 1 1 .01 0M9 9a3 3 0 1 1 4 3q-1 .5-1 1.5m0 3h.01',
 speed:'M14 2 4 14h7l-1 8 10-12h-7z',growth:'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z',
 radar:'M12 22a10 10 0 1 1 10-10M12 17a5 5 0 1 1 5-5m-5 0 9 6',
 magnet:'M3 4h6v9a3 3 0 0 0 6 0V4h6v9a9 9 0 0 1-18 0ZM3 8h6m6 0h6',
 shield:'M12 2 3 6q0 12 9 16 9-4 9-16ZM8 12l3 3 5-6',crown:'M2 6l5 5 5-8 5 8 5-5-3 12H5zM6 21h12',
 trail:'M8 21a5 5 0 1 1 .01 0M16 10a4 4 0 1 1 .01 0M20 17a2 2 0 1 1 .01 0',
 fish:'M2 12Q8 1 17 10L22 6v12l-5-4Q8 23 2 12Zm6-1h.05',
 pause:'M8 5v14M16 5v14',play:'M6 3v18l15-9Z'
};
export const icon=id=>id==='cages'?CAGE_ICON:`<svg viewBox="0 0 24 24" fill="${id==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[id]}"/></svg>`;
const coin='<i class="sk-coin" aria-hidden="true">✦</i>';
const titles={home:'Shark',shop:'Loja das marés',map:'Mapa do oceano',missions:'Missões do explorador',help:'Como jogar',cages:'Gaiolas de pesca',pause:'Jogo pausado',error:'Mergulho interrompido'};
const quick={shop:'Loja',map:'Mapa',missions:'Missões',cages:'Gaiolas',help:'Ajuda'};
const dock=()=>'<div class="sk-dock">'+Object.keys(quick).map(id=>`<button data-panel="${id}" title="${titles[id]}"><i>${icon(id)}</i><span>${quick[id]}</span></button>`).join('')+'</div>';
const meter=n=>`<div class="shark-xp"><i style="width:${Math.min(100,n*100)}%"></i></div>`;
function missions(p){
 return '<div class="shark-missions">'+MISSIONS.map((m,i)=>{
 const value=m.stat==='regions'?p.discovered.length:p[m.stat],done=p.claimed.includes(m.id);
 return `<div><i>${icon(['fish','growth','fish','map','crown'][i])}</i><section><b>${m.name}</b><small><span>${m.desc}</span> · ${Math.min(value,m.target)}/${m.target}</small>${meter(value/m.target)}</section><strong>${done?'✓':coin+' '+m.reward}</strong></div>`;
 }).join('')+'</div>';
}
function shop(p,tab){
 return `<div class="sk-tabs">${['Melhorias','Visuais','Acessórios'].map((n,i)=>`<button data-tab="${i}" aria-pressed="${tab===i}">${n}</button>`).join('')}</div><div class="shark-shop">${SHOP.map(item=>{
 const owned=p.owned.includes(item.id),rank=p.upgrades[item.id]||0,max=item.type==='upgrade'?rank>=item.max:item.type==='consumable'?p.shields>=3:false,equipped=p.skin===item.id||p.accessories.includes(item.id),price=priceFor(p,item);
 const look=['ocean','coral','mint','violet','gold','crown'].indexOf(item.id);
 const type=({skin:1,accessory:2})[item.type]||0;
 const status=item.type==='upgrade'?`Nível ${rank}/${item.max}`:item.type==='consumable'?`${p.shields}/3 na mochila`:equipped?'Equipado':owned?'Na coleção':'Visual permanente';
 return `<article ${type===tab?'':'hidden'} class="shark-item ${equipped?'equipped':''}">
 ${look>=0?`<i class="sk-look" style="background-position:${look*20}% center"></i>`:`<i style="--t:${type===2?'#ffc849':'#4df3df'}">${icon(item.id)}</i>`}
 <section><small>${status}</small><h3>${item.name}</h3><p>${item.desc}</p></section>
 <button data-buy="${item.id}" ${max||!owned&&p.coins<price||equipped&&item.type==='skin'?'disabled':''}>${max?'Completo':owned?(equipped?(item.type==='accessory'?'Retirar':'Equipado'):'Equipar'):`${coin} ${price} <span>Comprar</span>`}</button></article>`;
 }).join('')}</div><button data-panel="cages">${icon('cages')} Gaiolas · IntGem</button><p class="shark-note">As moedas do Shark não são IntGems. Compras e visuais ficam salvos neste navegador.</p>`;
}
const guide=[
 ['fish','Procure o ✓ verde','Encoste em peixes de nível menor para comer. O ⚠ marca os predadores. Peixes do seu nível são neutros.'],
 ['growth','Ganhe experiência','Coma algas brilhantes em qualquer nível. Cada pérola dourada vale 8 moedas.'],
 ['map','Nade e explore','Arraste o controle ou use WASD e as setas. E sobe e Q desce. Arraste a água para olhar ao redor.'],
 ['speed','Use o impulso','Segure Impulso, Espaço ou Shift para acelerar. Solte para recuperar energia.'],
 ['radar','Ajuste a câmera','Use dois dedos, a roda do mouse ou os botões − e +. Toque no olho para nadar em primeira pessoa.'],
 ['shield','Proteja suas vidas','Uma bolha bloqueia um ataque. Ao perder as três vidas, você mantém suas compras e seu nível, mas perde 25% do XP atual.']
];
export function renderPanel(panel,p,stored,tab){
 const wallet=`<span class="shark-wallet" title="Moedas">${coin} ${p.coins.toLocaleString('pt-BR')}</span>`;
 const sound=`<button data-sound aria-label="${p.sound?'Som ligado':'Som desligado'}" aria-pressed="${p.sound}">${icon(p.sound?'sound':'mute')}</button>`;
 const full=`<button data-full aria-label="Tela cheia">${icon('full')}</button>`;
 const status=stored?'Progresso salvo nesta conta e neste navegador.':'O navegador não permitiu salvar. Seu progresso só ficará nesta sessão.';
 const resume=text=>`<button data-resume class="sk-play">${icon('play')} <span>${text}</span></button>`;
 const current=regionAt(p.position.x,p.position.z);
 const progress=`<div class="sk-rank"><strong>${p.level}</strong><section><div><b>${REGIONS[current].name}</b><small>${p.level===60?'MAX':p.xp+' / '+needXP(p.level)+' XP'}</small></div>${meter(p.level===60?1:p.xp/needXP(p.level))}</section></div>`;
 if(panel==='home')return `<div class="sk-bar"><button data-exit>${icon('back')} Integro Box</button>${wallet}${sound}${full}</div>
 <div class="sk-hero"><h1 id="sharkHeading"><img src="./assets/shark/title.svg" alt="Shark"><span class="shark-sr-only">Pequeno hoje. Gigante amanhã.</span></h1>
 ${progress}${resume(p.eaten||p.algaeEaten||p.level>1?'Continuar':'Mergulhar agora')}${dock()}${stored?'':'<p>'+status+'</p>'}</div>`;
 let body='';
 if(panel==='pause')body=`${progress}${resume('Voltar ao oceano')}${dock()}<div class="sk-settings">${sound}${full}<label>Gráficos <select id="sharkQuality"><option value="auto" ${p.quality==='auto'?'selected':''}>Automático</option><option value="low" ${p.quality==='low'?'selected':''}>Leve</option></select></label></div><button data-panel="home">${icon('back')} Menu inicial</button> <button data-exit>Catálogo</button><p class="shark-note">${status}</p>`;
 if(panel==='shop')body=shop(p,tab);
 if(panel==='cages')body='<div id="sharkCageContent"></div>';
 if(panel==='help')body='<div class="shark-help">'+guide.map(([id,title,desc])=>`<article>${icon(id)}<h3>${title}</h3><p>${desc}</p></article>`).join('')+'</div>';
 if(panel==='map')body=`<p>Marque um destino e siga a seta no oceano.</p><div class="shark-world-map">${REGIONS.map((r,i)=>`<button data-destination="${i}" style="--x:${i%3*50}%;--y:${i<3?0:100}%"><i></i><span>${i===current?'● '+(i+1):'0'+(i+1)}</span><b>${r.name}</b><small><span class="sk-min">${r.level}+</span>　${i===current?'Você está aqui':p.discovered.includes(i)?'✓ Descoberta':coin+' +100'}</small></button>`).join('')}</div><h3>Missões do explorador</h3>${missions(p)}`;
 if(panel==='missions')body=`<p>As recompensas entram automaticamente no seu saldo.</p>${missions(p)}`;
 if(panel==='error')body='<p>Não foi possível abrir o cenário 3D.</p><button data-retry>Tentar em modo leve</button><button data-exit>Catálogo</button>';
 return `<div class="sk-heading"><button data-back aria-label="Voltar">${icon('back')}</button><h2 id="sharkHeading">${titles[panel]}</h2>${panel==='map'?'<strong>'+p.discovered.length+'/6</strong>':panel==='cages'?'':wallet}</div><div class="sk-body">${body}</div>`;
}

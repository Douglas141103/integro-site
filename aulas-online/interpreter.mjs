import {mountAudio} from './interpret-audio.mjs?v=20261213-talk2';
import {mountLanguageControls} from './interpret-controls.mjs?v=20261213-talk2';
import {mountMaterial} from './interpret-material.mjs?v=20261213-talk1';
const languages={pt:'Português',en:'English',es:'Español',de:'Deutsch',fr:'Français',it:'Italiano',ja:'日本語',ko:'한국어',zh:'中文',hi:'हिन्दी',ru:'Русский',vi:'Tiếng Việt',id:'Bahasa Indonesia'};
const globe='<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="1.7" fill="none"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>';
export function mountInterpreter(room,db,root,notebookOpen){
 const {isTeacher:teacher,member_id:me}=room.self;
 let cfg=null,lastChange=0,closed=false,submitting=false,signature='',deadline;
 const doc=root.ownerDocument,widget=doc.createElement('div'),dialog=doc.createElement('dialog'),strip=doc.createElement('div');
 widget.className='it-button';widget.innerHTML='<button type="button" class="secondary" aria-haspopup="dialog">'+globe+'<span></span></button>';
 root.querySelector('#fullscreen').before(widget);
 const button=widget.firstChild;
 dialog.className='it-dialog';dialog.setAttribute('aria-labelledby','it-heading');
 dialog.innerHTML=`
 <div class="it-title"><h3 id="it-heading">${teacher?'Tradução simultânea':'Idioma · Language'}</h3><button type="button" class="secondary" data-x aria-label="Fechar / Close">×</button></div>
 <form>
 ${teacher?`<label>Modalidade<select name="mode">
 <option value="off">Convencional · sem tradução</option>
 <option value="voice">Internacional · voz e legendas</option>
 <option value="full">Completa · voz, legendas e textos</option></select></label>`:''}
 <label data-language>${teacher?'Idioma do professor':'Quero ouvir em · Listen in'}<select name="lang"></select></label>
 <p data-hint></p><p data-cost></p>
 <label class="it-return" hidden><input name="reply" type="checkbox"> Traduzir minha voz para o professor · Translate my voice</label>
 <fieldset><legend>Meu áudio · My audio</legend>
 <label class="it-check"><input name="cc" type="checkbox" checked> Legendas · Captions</label>
 <label>Original <input name="original" type="range" min="0" max="100" value="10"><output>10%</output></label>
 <label>Tradução · Translation <input name="volume" type="range" min="0" max="100" value="100"><output>100%</output></label>
 </fieldset>
 <p role="alert" data-msg></p>
 <div class="it-actions"><button type="button" class="danger" data-off>Desativar para todos</button><button type="submit"></button></div></form>`;
 root.append(dialog);
 strip.className='it-strip';
 strip.innerHTML='<div class="it-bar"><span role="status"></span><button type="button" data-pick>Escolher idioma · Choose language</button><button type="button" data-unlock hidden>Ouvir / Play</button><button type="button" data-again hidden>Falha na voz · Tentar novamente</button></div><div class="it-captions" aria-live="off"></div>';
 root.querySelector('.room-dock').before(strip);
 const find=q=>dialog.querySelector(q),bar=q=>strip.querySelector(q),form=find('form'),fields=form.elements;
 const lang=fields.namedItem('lang'),mode=fields.namedItem('mode'),msg=find('[data-msg]'),submit=find('[type=submit]'),off=find('[data-off]'),cc=fields.namedItem('cc');
 const playing=()=>teacher?cfg?.host===me?cfg.lang:'':cfg?.choices[me]||'';
 const locked=()=>!teacher&&!!cfg?.fixed?.[me];
 const replies=fields.namedItem('reply');
 const send=async body=>{
  const {data,error}=await db.functions.invoke('online-translate',{body:{...room.context,...body},signal:AbortSignal.timeout(38000)});
  if(error||!data)throw Error('Serviço indisponível.');
  return data;
 };
 const material=mountMaterial(root,notebookOpen,send);
 const controls=mountLanguageControls(root,room,bar('.it-bar'),{languages,globe,assign});
 const audio=mountAudio(room,db,{settings:()=>cfg,send,activity:controls.activity,
  original:()=>Number(fields.namedItem('original').value)/100,volume:()=>Number(fields.namedItem('volume').value)/100,
  error:show=>{bar('[data-again]').hidden=!show;},unlock:show=>{bar('[data-unlock]').hidden=!show;},
  caption(id,text){
   const host=bar('.it-captions');let node=[...host.children].find(n=>n.dataset.id===id);
   if(!text){node?.remove();return;}
   if(!node){node=doc.createElement('div');node.dataset.id=id;host.append(node);}
   node.textContent=text;node.lang=playing();node.dir='auto';host.scrollTop=host.scrollHeight;
  }
 });
 function formState(){
  const secondary=teacher&&cfg&&cfg.host!==me;
  const enabled=teacher?mode.value!=='off':Boolean(lang.value);
  const full=teacher?mode.value==='full':cfg?.mode==='full';
  if(teacher)mode.disabled=!!secondary;
  find('[data-language]').hidden=teacher&&!enabled;
  lang.disabled=!!secondary||(!teacher&&!cfg)||locked();
  find('.it-return').hidden=!locked()||!enabled;
  off.hidden=!teacher||!cfg;submit.hidden=!!secondary;
  find('fieldset').hidden=!enabled||!!secondary;
  submit.textContent=locked()&&!enabled?'Fechar · Close':teacher?(enabled?(cfg?'Aplicar':'Liberar para a turma'):'Manter convencional'):'Aplicar · Apply';
  if(teacher&&cfg&&!enabled)submit.textContent='Desativar';
  find('[data-hint]').textContent=secondary?'Tradução em outro aparelho. Use o microfone de lá.':teacher?
    (enabled?'Em Pessoas, defina o idioma de cada aluno ou deixe que ele escolha. Use o microfone deste aparelho. Mudar a modalidade ou o idioma da aula reinicia as escolhas.':'O áudio original continua entre os participantes.'):
    locked()?'Idioma definido pelo professor. Você controla seu som e suas legendas. / Language set by your teacher.':(enabled?'Você ouvirá o professor no idioma escolhido. Suas perguntas serão traduzidas para ele.':'Áudio original · Original audio');
  find('[data-cost]').textContent=enabled&&!secondary?
    (teacher?'A OpenAI processa a voz por US$ 0,034/min por canal ativo, incluindo pausas. Alunos no mesmo idioma compartilham a fala do professor. Cada retorno usa um canal.':'Com a tradução da sua voz ativa, a OpenAI processa sua fala quando o microfone está ligado. / OpenAI processes your voice when voice translation and your mic are on.')+
    (full?' Chat, atividades e textos do caderno usam IA. Quadro sob pedido. '+(teacher?'Cobrança adicional por tokens.':'/ Text is also translated by AI.'):''):'';
 }
 function edit(){
  msg.textContent='';if(teacher)mode.value=cfg?.mode||'off';
  lang.replaceChildren();
  if(!teacher)lang.add(new Option('Original · '+(languages[cfg?.lang]||''),''));
  for(const [k,name] of Object.entries(languages))if(teacher||k!==cfg?.lang)lang.add(new Option(name,k));
  lang.value=teacher?cfg?.lang||'pt':playing();
  replies.checked=!cfg?.listenOnly?.[me];
  formState();
 }
 function open(){if(!teacher&&!cfg)return;edit();dialog.showModal();}
 button.onclick=bar('[data-pick]').onclick=open;
 find('[data-x]').onclick=()=>dialog.close();
 mode?.addEventListener('change',formState);lang.onchange=formState;
 cc.onchange=()=>{bar('.it-captions').hidden=!cc.checked;};
 for(const slider of form.querySelectorAll('[type=range]'))slider.oninput=()=>{
  slider.nextElementSibling.textContent=slider.value+'%';audio.mix();
 };
 bar('[data-again]').onclick=audio.retry;
 bar('[data-unlock]').onclick=()=>{bar('[data-unlock]').hidden=true;audio.play();};
 function redraw(){
  const selected=playing(),owner=cfg?.host===me;
  widget.hidden=!teacher&&!cfg;strip.hidden=!cfg;
  button.dataset.on=String(Boolean(cfg));button.querySelector('span').textContent=teacher?'Tradução'+(cfg?' · ativa':''):selected?languages[selected]:'Idioma / Language';
  const replyPrompt=locked()&&selected&&cfg.listenOnly?.[me];
  bar('[data-pick]').hidden=teacher||(!replyPrompt&&(locked()||Boolean(selected)));
  bar('[data-pick]').textContent=replyPrompt?'Traduzir minha voz · Translate my voice':'Escolher idioma · Choose language';
  if(!cfg)bar('[data-unlock]').hidden=true;
  const line=bar('[role=status]');
  if(!cfg)line.textContent='';
  else if(teacher){
   const list=Object.values(cfg.choices);
   const outdated=[...room.peers.values()].some(p=>p.person.protocol<4);
   line.textContent=owner?(cfg.mode==='full'?'Completa':'Voz e legendas')+' · '+(list.length?list.map(l=>languages[l]).join(', '):'Aguardando escolhas')+(outdated?' · Peça para atualizar a página nos aparelhos antigos.':''):'Ativa no outro aparelho do professor';
  }else line.textContent=locked()?'Professor · '+(languages[selected]||'Original')+' · '+(selected||cfg.lang).toUpperCase():selected?'Tradução · '+languages[selected]:'Tradução disponível';
  material.set(cfg?.mode==='full'?selected:'',cfg?.epoch||'');
 }
 function sync(value,started=Date.now()){
  if(closed||started<lastChange)return;
  clearTimeout(deadline);
  if(value)deadline=setTimeout(()=>sync(null),16000);
  const next=JSON.stringify(value??null);
  if(signature!==next){
   const old=cfg;cfg=value??null;signature=next;
   if(old?.epoch!==cfg?.epoch||old?.choices?.[me]!==cfg?.choices?.[me]||
      old?.fixed?.[me]!==cfg?.fixed?.[me]||old?.listenOnly?.[me]!==cfg?.listenOnly?.[me]){
    bar('.it-captions').replaceChildren();
    if(dialog.open&&!submitting){if(!cfg&&!teacher)dialog.close();else edit();}
   }
   redraw();
  }
  controls.sync(cfg);audio.refresh();
 }
 // Serialize assignments so a slow response cannot restore the previous student's setting.
 let edits=Promise.resolve();
 function assign(id,operation,language,epoch){
  const commit=async()=>{
   if(closed||cfg?.epoch!==epoch||!teacher)throw Error('Confira a configuração da aula.');
   const data=await room.request('interpret',{operation,language,epoch,target_id:id});
   if(!closed&&cfg?.epoch===epoch){lastChange=Date.now();sync(data.translation,lastChange);}
  };
  const result=edits.then(commit);edits=result.catch(()=>{});return result;
 }
 async function update(operation,language){
  if(submitting||closed)return;
  if(operation==='reply'){
   if(!locked()||!language||replies.checked===!cfg.listenOnly?.[me]){dialog.close();return;}
  }else if(teacher&&operation===(cfg?.mode||'off')&&(!cfg||language===cfg.lang)||!teacher&&language===playing()){dialog.close();return;}
  submitting=submit.disabled=off.disabled=true;msg.textContent='';
  try{
   const data=await room.request('interpret',{operation,language,epoch:cfg?.epoch??null,...(operation==='reply'?{enabled:replies.checked}:{})});
   lastChange=Date.now();sync(data.translation,lastChange);dialog.close();
  }catch(e){msg.textContent=e.message||'Não foi possível salvar. Tente novamente.';}
  finally{submitting=submit.disabled=off.disabled=false;}
 }
 off.onclick=()=>update('off','');
 form.onsubmit=e=>{e.preventDefault();void update(teacher?mode.value:locked()?'reply':'listen',lang.value);};
 redraw();
 return {...audio,sync,dispose(){
  closed=true;clearTimeout(deadline);audio.dispose();controls.dispose();material.dispose();dialog.close();dialog.remove();widget.remove();strip.remove();
 }};
}

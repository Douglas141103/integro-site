import {globe,splash} from './globe.js'
import icons from './icons.js'
import {marked} from 'marked'
import DOMPurify from 'dompurify'
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],el=(cls,parent,html='')=>{const e=document.createElement('div');e.className=cls;e.innerHTML=html;parent.append(e);return e}
const icon=i=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'+icons[i]+'</svg>'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const btn=(act,label,i='',cls='listbtn',args='')=>'<button type="button" class="'+cls+'" data-act="'+act+'" '+args+'>'+(i?icon(i):'')+label+'</button>'
const small=(act,i,title)=>btn(act,'',i,'icon','aria-label="'+title+'" title="'+title+'"')
$$('[data-i]').forEach(e=>{e.outerHTML=icon(e.dataset.i).replace('<svg','<svg class="'+e.className+'"')})
const phone=()=>matchMedia('(max-width:900px)').matches
const app=$('#app'),modal=$('#modal'),field=$('#question'),log=$('#turns'),chat=$('#conversation'),history=$('#history'),access=$('#access'),guestAccess=access.innerHTML
const get=k=>{try{return localStorage.getItem('ii.'+k)}catch{}}
const put=(k,v)=>{try{localStorage.setItem('ii.'+k,v)}catch{}}
const visitor=get('id')||(crypto.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{let r=crypto.getRandomValues(new Uint8Array(1))[0]%16;return (c==='x'?r:(r&3)|8).toString(16)}))
put('id',visitor)
let token=get('session')||'',user=null,usage=null,thread=null,threads=[],context=[],active=false,image=false,photo='',toastTimer,gen=0,loaded=true
let stopGlobe=globe($('#earth'))
if(!matchMedia('(prefers-reduced-motion:reduce)').matches)splash()
const errors={quota:'Você usou a cota mensal deste recurso.',name:'Informe seu nome.',input:'Verifique os campos.',member:'Entre ou crie uma conta para usar este recurso.',fields:'Use de 3 a 32 caracteres no usuário e pelo menos 8 na senha (até 72 bytes).',login:'Usuário ou senha incorretos.',taken:'Este nome de usuário já está em uso.',code:'Verifique o usuário e o código de recuperação.',rate:'Muitas tentativas nesta rede. Tente mais tarde.',busy:'Há um pedido em andamento. Aguarde a conclusão.',session:'Sua sessão expirou. Entre novamente.',missing:'Conversa ou imagem indisponível.',length:'Sua mensagem ultrapassou o limite. Reduza o texto e tente outra vez.',photo:'Escolha uma imagem JPG, PNG ou WebP menor.',budget:'O limite compartilhado para este recurso foi atingido neste mês.',provider:'Não foi possível gerar a resposta. Tente de novo em instantes.',service:'O serviço está indisponível no momento. Tente novamente.',safety:'Esse pedido foi recusado. Tente outra descrição.',network:'Não foi possível conectar. Verifique sua internet e tente novamente.'}
function toast(text){
 const e=$('#toast');clearTimeout(toastTimer)
 if(modal.open){let a=$('#notice')||el('alert',modal);a.id='notice';a.role='alert';a.textContent=text;return}
 e.hidden=false;e.textContent=text;toastTimer=setTimeout(()=>e.hidden=true,4600)
}
async function call(op,info={}){
 const auth=token
 let data
 try{
  const r=await fetch('https://kvdfnmwuxmpalsyuytwt.supabase.co/functions/v1/integro-inteligence',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op,visitor,token:auth,...info}),cache:'no-store'})
  data=await r.json()
 }catch{throw Error(errors.network)}
 if(data.err){
  if(data.err==='session'&&auth===token&&auth){resetAuth();load()}
  throw Error(errors[data.err]||errors.service)
 }
 if(token!==auth)throw Error('A conta foi alterada.')
 return data
}
function state(d){
 user=d.user;usage=d.usage
 $('#count').textContent=usage.used+' / '+usage.limit
 $('.track span').style.width=Math.min(100,100*usage.used/usage.limit)+'%'
 $('#meter').title='Mensagens usadas neste mês. Toque para ver detalhes.'
 access.innerHTML=user?btn('account','<b>'+esc(user.name[0].toUpperCase())+'</b><span class="elide">'+esc(user.name)+'</span>'+icon('chevron-down'),'','user','aria-label="Minha conta"'):guestAccess
 field.maxLength=user?8000:1000
}
function recents(items,container=history){
 container.replaceChildren()
 for(let t of items){
  let e=el('recent'+(thread===t.id?' current':''),container)
  e.dataset.id=t.id
  e.innerHTML=btn('open','<span>'+esc(t.title)+'</span>',t.pinned?'pin':'','')+small('options','ellipsis','Opções da conversa')
 }
}
async function list(){
 if(!user){
  threads=[]
  history.innerHTML='<div class="empty">Entre para salvar conversas e acessar seu histórico em outros dispositivos.'+btn('signup','Criar uma conta'+icon('chevron-right'),'','link')+'</div>'
  return
 }
 try{
  threads=(await call('history')).threads
  recents(threads)
  if(!threads.length)el('empty',history,'Suas conversas vão aparecer aqui.')
 }catch(e){toast(e.message)}
}
async function load(){
 try{let d=await call('status');if(!active){state(d);await list()}}
 catch(e){if(!user)list();toast(e.message)}
}
function resetAuth(){
 token='';put('session','');user=null;usage=null;access.innerHTML=guestAccess
 history.replaceChildren();threads=[];$('#count').textContent='— / —';$('.track span').style.width='0'
 modal.close();clearChat();list()
}
function clearChat(){
 gen++;loaded=true;thread=null;context=[];log.replaceChildren();app.classList.remove('chat','open');setPhoto('');setImage(false);field.value='';size()
 if(!stopGlobe)stopGlobe=globe($('#earth'))
 if(user&&threads.length)recents(threads)
}
function panel(title,content){
 modal.innerHTML='<div class="pophead"><h2 id="modalTitle">'+esc(title)+'</h2>'+small('close','x','Fechar')+'</div>'+content
 if(!modal.open)modal.showModal()
}
function authForm(op='login',lead=''){
 const signup=op==='signup',recover=op==='recover',title=signup?'Criar conta':recover?'Redefinir senha':'Entrar'
 const field=(label,name,type,more='')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" required '+more+'></label>'
 panel(title,(lead?'<p>'+esc(lead)+'</p>':'')+'<p>'+(signup?'Com uma conta gratuita, você salva o histórico, envia fotos e cria imagens.':recover?'Use o código que você guardou ao criar a conta.':'Use seu usuário do Integro Inteligence.')+'</p><form id="sign">'+
 (signup?field('Seu nome','name','text','autocomplete="name" maxlength="55" minlength="2"'):'')+
 field('Usuário','handle','text','autocomplete="username" placeholder="Ex. maria.silva" minlength="3" maxlength="32" autocapitalize="none" spellcheck="false"')+
 (signup?'<small>Use letras sem acento, números, ponto, hífen ou sublinhado.</small>':'')+
 (recover?field('Código de recuperação','code','text','autocapitalize="none" spellcheck="false"'):'')+
 field((recover?'Nova senha':'Senha')+(signup||recover?' · mínimo de 8 caracteres':''),'password','password','minlength="8" maxlength="72" autocomplete="'+(signup||recover?'new-password':'current-password')+'"')+
 (signup?'<small>As mensagens e imagens são processadas pela OpenAI. Você pode excluir conversas ou a conta quando quiser. Evite enviar dados sensíveis.</small>':'')+
 '<button class="primary">'+title+'</button></form><div class="bottom">'+(signup||recover?btn('login','Voltar para entrar','','link'):btn('signup','Criar conta','','link')+btn('recover','Esqueci minha senha','','link'))+'</div>')
 $('#sign').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,b=form.querySelector('.primary')
  b.disabled=true
  try{
   let d=await call(op,Object.fromEntries(new FormData(form)))
   const draft=$('#question').value
   token=d.token;put('session',token);modal.close();clearChat();fieldOfChat(draft);state(d);list()
   if(d.code){
    panel('Guarde seu código','<p>Usuário <strong>'+esc(user.handle)+'</strong>. Este código permite recuperar sua senha. Guarde-o em local seguro. Ele só aparece agora.</p><code>'+esc(d.code)+'</code>'+btn('copycode','Copiar código','copy','listbtn')+btn('close','Já guardei','','primary'))
    $('[data-act=copycode]').onclick=()=>copy(d.code)
   }
  }catch(e){toast(e.message)}finally{b.disabled=false}
 }
}
function fieldOfChat(s){field.value=s;size()}
function meter(){
 if(!usage){load();return toast('Consultando o uso mensal…')}
 panel('Uso mensal','<div class="row">'+icon('message-circle')+'<strong>'+usage.used+' de '+usage.limit+' mensagens</strong></div><div class="row">'+icon('image')+'<strong>'+(user?usage.images+' de '+usage.maxImages+(usage.maxImages===1?' imagem':' imagens'):'Imagens disponíveis com conta')+'</strong></div><div class="alert">A cota é renovada no dia 1º de cada mês, pelo horário de Manaus. A geração de imagens tem cota separada. O serviço também depende do saldo mensal compartilhado.</div>'+(user?'':btn('signup','Criar conta gratuita','','primary')+btn('login','Já tenho uma conta','','link')))
}
function about(){
 panel('Ajuda e privacidade','<p>O Integro Inteligence escolhe o modelo conforme o pedido. Toque em Uso mensal para ver seu saldo ou em Criar imagem para gerar uma arte.</p><p>Em modo visitante, o texto fica nesta tela até iniciar outra conversa ou sair. Um identificador local é usado para calcular a cota. Com uma conta, o histórico e as imagens geradas ficam no banco do Instituto até você excluí-los. A foto anexada é enviada para análise e não fica no histórico.</p><p>Textos e fotos são processados pela OpenAI. Evite enviar informações sensíveis. Os contadores técnicos ajudam a controlar custos e abuso.</p>'+btn('intro','Rever abertura','rotate-ccw')+'<a class="listbtn" href="licencas.txt" target="_blank" rel="noopener">Créditos e licenças '+icon('external-link')+'</a>')
}
function account(){
 panel('Minha conta','<div class="row"><b class="avatar">'+esc(user.name[0].toUpperCase())+'</b><div class="elide"><strong>'+esc(user.name)+'</strong><small>@'+esc(user.handle)+'</small></div></div>'+btn('meter','Uso mensal','message-circle')+btn('logout','Sair deste dispositivo','log-out')+btn('deleteAccount','Excluir conta','trash-2','listbtn danger'))
}
function search(){
 panel('Pesquisar conversas','<input id="filter" placeholder="Buscar pelo título" aria-label="Buscar pelo título"><div class="list"></div>')
 let f=$('#filter')
 f.oninput=()=>{let a=threads.filter(t=>t.title.toLowerCase().includes(f.value.toLowerCase()));recents(a,$('.list'));if(!a.length)el('empty',$('.list'),'Nenhuma conversa encontrada.')}
 f.oninput();f.focus()
}
async function gallery(){
 panel('Minhas imagens','<p>Carregando…</p>')
 let images=(await call('gallery')).images
 if(!modal.open||$('#modalTitle').textContent!=='Minhas imagens')return
 panel('Minhas imagens',images.length?'<p>Selecione uma imagem para abrir a conversa e baixar o arquivo.</p><div class="list">'+images.map(x=>btn('open','<span class="elide">'+esc(x.question)+'</span>','image','listbtn','data-id="'+x.thread_id+'" data-picture="'+x.id+'"')).join('')+'</div>':'<p>Suas imagens geradas vão aparecer aqui.</p>'+btn('make','Criar imagem','image-plus','primary'))
}
function options(t){
 panel('Opções da conversa','<p>'+esc(t.title)+'</p>'+btn('pin',t.pinned?'Desafixar':'Fixar no início','pin')+btn('rename','Renomear','pen-line')+btn('remove','Excluir conversa','trash-2','listbtn danger'))
 modal.dataset.thread=t.id
}
function confirmOp(op,t){
 const del=op==='deleteAccount',rename=op==='rename'
 panel(rename?'Renomear conversa':del?'Excluir conta?':'Excluir conversa?',(rename?'':'<p>'+(del?'Sua conta, as conversas e as imagens serão excluídas de forma permanente. Confirme com a senha.':'A conversa e suas imagens serão excluídas de forma permanente.')+'</p>')+'<form id="confirm">'+(rename?'<input aria-label="Novo título" name="title" maxlength="86" required value="'+esc(t.title)+'">':del?'<input type="password" aria-label="Senha" name="password" placeholder="Senha" required autocomplete="current-password">':'')+'<div class="bottom">'+btn('close','Cancelar','','link')+'<button class="'+(rename?'link':'danger')+'">'+(rename?'Salvar':'Excluir definitivamente')+'</button></div></form>')
 $('#confirm').onsubmit=async e=>{
  e.preventDefault()
  try{
   await call(op,{thread:t?.id,...Object.fromEntries(new FormData(e.currentTarget))})
   modal.close()
   if(del){resetAuth();load();return}
   if(op==='remove'&&t.id===thread)clearChat()
   await list()
  }catch(err){toast(err.message)}
 }
}
async function copy(s){
 try{await navigator.clipboard.writeText(s);toast('Copiado.')}
 catch{let temp=document.createElement('textarea');(modal.open?modal:document.body).append(temp);temp.value=s;temp.select();toast(document.execCommand('copy')?'Copiado.':'Selecione o texto para copiar.');temp.remove()}
}
function size(){
 field.style.height='auto';field.style.height=field.scrollHeight+'px'
}
function setPhoto(s){
 photo=s;$('#preview').hidden=!s
 if(s)$('#preview img').src=s;else $('#preview img').removeAttribute('src')
}
function setImage(on){
 image=on;$('[data-act=image]').setAttribute('aria-pressed',String(on))
 field.placeholder=on?'Descreva a imagem que você quer criar…':'Pergunte ao Inteligence…'
}
$('#file').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return
 try{
  if(file.size>13000000||!/^image\/(png|jpeg|webp)$/.test(file.type))throw Error()
  const bm=await createImageBitmap(file)
  const c=document.createElement('canvas'),r=Math.min(1,1100/Math.max(bm.width,bm.height))
  c.width=bm.width*r;c.height=bm.height*r
  let ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bm,0,0,c.width,c.height);bm.close()
  if(user)setPhoto(c.toDataURL('image/jpeg',.85))
  field.focus()
 }catch{toast(errors.photo)}
}
function start(){
 app.classList.add('chat');app.classList.remove('open');stopGlobe?.();stopGlobe=null;size()
}
function scroll(){chat.scrollTop=chat.scrollHeight}
function question(q,src){
 const ask=el('ask',log)
 if(src){const im=new Image();im.src=src;im.alt='Foto anexada';ask.append(im)}
 ask.append(document.createTextNode(q));return ask
}
function showImage(parent,data,actions){
 const mime=data.startsWith('iVBOR')?'png':'jpeg'
 const pic=new Image();pic.src='data:image/'+mime+';base64,'+data;pic.className='result';pic.alt='Imagem gerada pelo Integro Inteligence'
 parent.insertBefore(pic,actions)
 const save=document.createElement('button')
 save.innerHTML=icon('download')+'Salvar'
 save.onclick=()=>{
  if(window.IntegroApp?.save){window.IntegroApp.save(data);return}
  let a=document.createElement('a');a.href=pic.src;a.download='Inteligence-'+Date.now()+'.'+mime;a.click()
 }
 actions.prepend(save)
}
function formatted(source,parent){
 const formulas=[]
 const md=source.replace(/\x60{3}[\s\S]*?\x60{3}|\x60[^\n\x60]*\x60|\\\[([\s\S]*?)\\\]|\\\((.+?)\\\)|\$\$([\s\S]*?)\$\$|\$(?!\s)([^$\n]*?\S)\$(?!\d)/g,(s,a,b,c,d)=>{
  if(s[0]==='\x60'||s.length>3200||formulas.length>160)return s
  const n=formulas.push({formula:a??b??c??d,display:a!=null||c!=null})
  return '⟬II'+n+'⟭'
 })
 const html=DOMPurify.sanitize(marked.parse(md,{breaks:true}),{ALLOWED_TAGS:['p','strong','em','del','br','hr','ol','ul','li','pre','code','h1','h2','h3','h4','h5','h6','blockquote','table','thead','tbody','tr','td','th','a','sub','sup'],ALLOWED_ATTR:['href','start'],ALLOW_DATA_ATTR:false})
 const prose=el('prose',parent,html)
 if(formulas.length){
  const it=document.createTreeWalker(prose,NodeFilter.SHOW_TEXT)
  const nodes=[]
  while(it.nextNode())if(it.currentNode.data.includes('⟬II'))nodes.push(it.currentNode)
  for(let node of nodes){
   const frag=document.createDocumentFragment()
   for(let s of node.data.split(/(⟬II\d+⟭)/)){
    const x=/^⟬II(\d+)⟭$/.exec(s),item=x&&formulas[Number(x[1])-1]
    if(!item){frag.append(s);continue}
    const span=document.createElement('span')
    span.className=item.display?'equation':'math'
    try{window.temml.render(item.formula,span,{displayMode:item.display,throwOnError:true,trust:false,maxExpand:300,maxSize:[30,30]})}
    catch{span.textContent=item.formula}
    frag.append(span)
   }
   node.replaceWith(frag)
  }
 }
 return prose
}
function modelName(model){
 return model.replace(/^gpt-/,'GPT ').replaceAll('-',' ').replace(/\b[a-z]/g,v=>v.toUpperCase())
}

function render(x){
 const root=el('ans',log,'<div class="author"><img src="marca.svg" alt="">Inteligence</div>')
 root.dataset.turn=x.id||''
 const prose=formatted(x.answer,root)
 for(let a of prose.querySelectorAll('a')){
  if(!/^https?:\/\//i.test(a.getAttribute('href')||'')){a.removeAttribute('href');continue}
  a.target='_blank';a.rel='noreferrer noopener'
 }
 const act=el('actions',root,btn('copy','Copiar','copy','')+btn('again','Reutilizar','rotate-ccw','')+'<span>'+esc(modelName(x.model))+'</span>')
 act.children[0].onclick=()=>copy(x.answer)
 act.children[1].onclick=()=>{if(!active){fieldOfChat(x.question);setImage(!!x.picture);field.focus()}}
 if(typeof x.picture==='string')showImage(root,x.picture,act)
 else if(x.picture){
  let pending=el('phase',root,'Carregando imagem…')
  call('picture',{id:x.id}).then(d=>{pending.remove();showImage(root,d.image,act)}).catch(e=>pending.textContent=e.message)
 }
 return root
}
async function showThread(id,before,pictureId){
 if(!before){modal.close();clearChat();thread=id;start();recents(threads)}
 const epoch=gen;loaded=false
 const loading=el('phase',log,'<img src="marca.svg" alt="">Abrindo conversa…')
 try{
  const data=await call('turns',{thread:id,before})
  if(epoch!==gen)return
  loading.remove()
  const old=Array.from(log.children),pos=chat.scrollHeight
  if(data.turns.length===60){
   const more=el('row',log,btn('more','Carregar anteriores','arrow-up','link'))
   more.firstChild.onclick=()=>{more.remove();showThread(id,data.turns[0].created)}
  }
  for(const x of data.turns){question(x.question);render(x)}
  log.append(...old)
  if(before)chat.scrollTop=chat.scrollHeight-pos
  else scroll()
  if(pictureId)log.querySelector('[data-turn="'+pictureId+'"]')?.scrollIntoView({block:'center'})
 }catch(e){if(epoch===gen){loading.remove();toast(e.message);if(!before)clearChat()}}
 finally{if(epoch===gen)loaded=true}
}
function setActive(v){
 active=v;$('#send').disabled=v;field.readOnly=v;$$('.tools button').forEach(b=>b.disabled=v)
}
async function send(e){
 e.preventDefault()
 let q=field.value.trim()
 if(!q){field.focus();return}
 if(active||!loaded)return
 if(!user&&token)return toast('Aguarde a conexão com sua conta.')
 if(!user&&usage?.used>=usage?.limit)return meter()
 const epoch=gen,pic=photo,make=image
 setActive(true);start()
 field.blur();fieldOfChat('');setPhoto('')
 const box=question(q,pic)
 let phase=el('phase',log,'<img src="marca.svg" alt=""><span role="status">'+(make?'Preparando sua imagem…':pic?'Analisando a foto…':'Selecionando o modelo…')+'</span>')
 scroll()
 const timer=setTimeout(()=>phase.lastChild.textContent=make?'Gerando sua imagem…':'Preparando a resposta…',1600)
 try{
  let d=await call('ask',{question:q,thread,image:make,photo:pic,context:user?undefined:context})
  if(epoch!==gen)return
  state(d);thread=d.thread||null
  if(!user)context=[...context,{question:q,answer:d.answer}].slice(-3)
  phase.remove()
  render({...d,question:q,id:d.turn});setImage(false)
  if(user)list()
  chat.scrollTop=Math.min(chat.scrollHeight-chat.clientHeight,box.getBoundingClientRect().top-chat.getBoundingClientRect().top+chat.scrollTop-18)
 }catch(err){
  if(epoch===gen){
   phase.remove();box.remove();setPhoto(pic);fieldOfChat(q)
   if(!log.children.length){app.classList.remove('chat');stopGlobe=globe($('#earth'))}
   if(err.message===errors.member)authForm('signup',err.message)
   else toast(err.message)
   if(err.message===errors.quota){meter();load()}
  }
 }finally{clearTimeout(timer);setActive(false)}
}
field.oninput=size
field.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!matchMedia('(pointer:coarse)').matches){e.preventDefault();send(e)}}
$('#compose').onsubmit=send
if(!window.IntegroApp){
 const apk=document.createElement('a')
 apk.href='Integro-Inteligence-1.0.apk';apk.download='Integro-Inteligence-1.0.apk'
 apk.innerHTML=icon('download')+'Baixar para Android'
 $('.sidefoot').prepend(apk)
}
$('#shade').onclick=()=>app.classList.remove('open')
modal.onclick=e=>{if(e.target===modal&&e.clientX<modal.getBoundingClientRect().left)modal.close()}
function back(){
 if(!$('#intro').hidden){$('#intro').click();return true}
 if(modal.open){modal.close();return true}
 if(app.classList.contains('open')){app.classList.remove('open');return true}
 if(active){toast('Aguarde a resposta.');return true}
 if(app.classList.contains('chat')){clearChat();return true}
 return false
}
window.integroBack=back
document.onkeydown=e=>{if(e.key==='Escape'&&!modal.open){app.classList.remove('open');if(!$('#intro').hidden)$('#intro').click()}}
const templates={write:'Ajude-me a escrever um texto sobre ',learn:'Explique com exemplos e exercícios o tema ',plan:'Monte um plano passo a passo para ',ideas:'Sugira cinco ideias criativas para '}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-act]');if(!b)return
 const op=b.dataset.act
 if(op==='menu'){app.classList.toggle(phone()?'open':'collapsed');return}
 if(op==='close'){modal.close();return}
 if(active&&!['auto','meter','about','copy'].includes(op))return toast('Aguarde a resposta atual.')
 if(['search','gallery','image','attach'].includes(op)&&!user)return authForm('signup','Entre ou crie sua conta para desbloquear imagens e histórico.')
 const id=b.closest('[data-id]')?.dataset.id||modal.dataset.thread,t=threads.find(t=>t.id===id)
 try{
  if(op in templates){fieldOfChat(templates[op]);setImage(false);field.focus();return}
  switch(op){
   case 'new':clearChat();loaded=true;field.focus();break
   case 'login':case 'recover':case 'signup':authForm(op);break
   case 'about':about();break
   case 'account':account();break
   case 'intro':modal.close();app.classList.remove('open');splash();break
   case 'meter':meter();break
   case 'auto':panel('Seleção automática','<p>O Inteligence escolhe um modelo de acordo com a complexidade da pergunta, o contexto e os anexos. O modelo usado aparece abaixo da resposta.</p><p>Visitantes usam a opção econômica. Contas cadastradas também podem fazer análises mais avançadas e criar imagens.</p>'+btn('close','Entendi','','primary'));break
   case 'search':search();break
   case 'gallery':await gallery();break
   case 'open':await showThread(id,null,b.dataset.picture);break
   case 'options':if(t)options(t);break
   case 'pin':await call('pin',{thread:id});modal.close();await list();break
   case 'remove':case 'rename':case 'deleteAccount':confirmOp(op,t);break
   case 'logout':await call('logout');resetAuth();load();break
   case 'image':if(!image&&usage.images>=usage.maxImages)return meter();setImage(!image);field.focus();break
   case 'make':modal.close();app.classList.remove('open');setImage(true);field.focus();break
   case 'attach':$('#file').click();break
   case 'clearphoto':setPhoto('');break
  }
 }catch(e){toast(e.message)}
})
window.addEventListener('storage',e=>{if(e.key==='ii.session'&&e.newValue!==token)location.reload()})
let lastRefresh=Date.now()
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastRefresh>120000&&!active){lastRefresh=Date.now();load()}})
load()

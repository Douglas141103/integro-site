import {capturePage,filePages} from './notebook-capture.mjs?v=20261209-pag1';
export function mountNotebook({doc,db,esc,reloadArchive,prepareFiles=filePages}){
 const win=doc.defaultView,$=id=>doc.getElementById(id),form=$('submission-form'),student=form.elements.student_id;
 let view,life,photos=[],previewUrl,rows=[],last='',sequence=0,timer,busy=false;
 const note=t=>{$('page-notice').textContent=t;};
 const live=v=>v===view&&view!=null;
 const currentStudent=()=>view?.canManage?null:student.value;
 async function rpc(name,args){const {data,error}=await db.rpc(name,args);if(error)throw error;return data;}
 function dispose(){
  life?.abort();view=null;sequence++;win.clearInterval(timer);busy=false;rows=[];last='';
  photos=[];if(previewUrl)win.URL.revokeObjectURL(previewUrl);previewUrl=null;$('page-preview').hidden=true;
  $('page-preview').removeAttribute('src');$('page-results').replaceChildren();$('page-guide').open=false;$('notebook-archive').open=false;note('');
 }
 function controls(){
  const row=rows.find(r=>r.student===student.value),used=row?.used;
  $('page-meter').value=used||0;$('page-quota').textContent=used==null?'Consultando limite…':used+' de 30 páginas enviadas · '+(30-used)+' disponíveis';
  const count=photos.length+form.elements.files.files.length,full=used>=30;
  $('page-selection').textContent=count?photos.length+' foto(s) capturada(s) · '+form.elements.files.files.length+' arquivo(s) selecionado(s)':'Nenhuma página selecionada.';
  $('page-discard').hidden=!count;$('page-discard').disabled=busy;
  for(const id of ['page-camera','page-pick'])$(id).disabled=busy||full||used==null;
  form.querySelector('[type=submit]').disabled=busy||!count||used==null||full;student.disabled=busy;
 }
 function gallery(){
  const snapshot=JSON.stringify(rows);if(last===snapshot)return;last=snapshot;
  const container=$('page-results'),opened=new Set([...container.querySelectorAll('details[open]')].map(e=>e.dataset.id));
  const first=!container.querySelector('details');
  const items=rows.map(r=>{
   const heading=view.canManage?'<h4>'+esc(r.name)+' · '+r.used+'/30 páginas</h4>':'';
   return heading+r.pages.map((p,i)=>{
    const status=p.status==='ready'?'Correção disponível':p.status==='failed'?'Correção pendente':p.retry?'Análise interrompida':'Analisando a página…';
    const questions=p.result?.questoes||[];
    let content=p.result?.observacao?'<p>'+esc(p.result.observacao)+'</p>':'';
    content+=questions.map(q=>'<section class="notebook-question"><strong>'+esc(q.numero)+' · '+esc(q.situacao)+'</strong>'+(q.enunciado?'<p>'+esc(q.enunciado)+'</p>':'')+'<p><b>Leitura do caderno</b> '+esc(q.leitura||'Sem resposta legível.')+'</p><p><b>Orientação</b> '+esc(q.orientacao)+'</p></section>').join('');
    if(p.feedback)content+='<p><strong>Devolutiva do professor</strong> '+esc(p.feedback)+'</p>';
    if(p.status==='failed')content+='<p>A foto foi recebida. '+(p.retry?'Tente analisar novamente.':'O professor pode conferir o original e devolver a orientação.')+'</p>';
    return '<details class="notebook-page" data-id="'+esc(p.id)+'" '+(opened.has(p.id)||first&&i===0?'open':'')+'><summary>'+esc(p.title)+' · '+status+'</summary>'+content+'<div class="notebook-actions"><button type="button" class="secondary" data-photo="'+esc(p.id)+'">Ver página original</button>'+(p.retry?'<button type="button" data-retry="'+esc(p.id)+'">Repetir análise</button>':'')+'</div></details>';
   }).join('');
  }).join('');
  container.innerHTML=(rows.some(r=>r.pages.length)?items:(view.canManage?items:'')+'<p>Nenhuma página enviada para correção nesta aula.</p>');
 }
 async function refresh(v=view){
  if(!live(v))return;const n=++sequence;
  try{const data=await rpc('online_notebook_list',{p_lesson:v.lesson.id,p_student:currentStudent()||null});
   if(!live(v)||n!==sequence)return;rows=data||[];gallery();controls();
  }catch{if(live(v)&&n===sequence)note('Não foi possível atualizar as páginas. Use Atualizar para tentar novamente.');}
 }
 function discard(){photos=[];form.elements.files.value='';if(previewUrl)win.URL.revokeObjectURL(previewUrl);previewUrl=null;$('page-preview').hidden=true;controls();}
 function open(v){
  dispose();view=v;life=new win.AbortController();form.reset();student.disabled=false;
  $('page-guide').hidden=!v.canManage;$('page-guide-text').value='';$('page-guide-save').disabled=true;
  if(v.canManage)rpc('online_notebook_guide',{p_lesson:v.lesson.id}).then(s=>{if(live(v)){$('page-guide-text').value=s||'';$('page-guide-save').disabled=false;}}).catch(()=>{if(live(v))note('Não foi possível carregar os critérios.');});
  controls();refresh(v);timer=win.setInterval(()=>{if(!doc.hidden&&!$('deliveries').hidden)refresh(v);},6000);
 }
 $('page-guide-save').onclick=async()=>{const v=view;if(!v?.canManage)return;const btn=$('page-guide-save');btn.disabled=true;
  try{await rpc('online_notebook_guide',{p_lesson:v.lesson.id,p_guide:$('page-guide-text').value});if(live(v))note('Critérios salvos para as próximas correções.');}
  catch{if(live(v))note('Não foi possível salvar os critérios.');}finally{if(live(v))btn.disabled=false;}};
 $('page-refresh').onclick=()=>{note('');refresh();};student.onchange=()=>{discard();rows=[];last='';$('page-results').replaceChildren();controls();refresh();};
 $('page-discard').onclick=discard;form.elements.files.onchange=controls;$('page-pick').onclick=()=>form.elements.files.click();
 $('page-camera').onclick=async()=>{const v=view;if(!v)return;
  try{const b=await capturePage({signal:life.signal});if(!live(v)||!b)return;
   if(b==='file'){form.elements.files.click();return;}
   photos.push(b);if(previewUrl)win.URL.revokeObjectURL(previewUrl);previewUrl=win.URL.createObjectURL(b);$('page-preview').src=previewUrl;$('page-preview').hidden=false;controls();
  }catch{if(live(v))note('Não foi possível abrir a câmera. Use Escolher fotos ou PDF.');}};
 async function invoke(query,body){
  const {data,error}=await db.functions.invoke('online-notebook-review?'+new URLSearchParams(query),{method:'POST',body});
  if(error){let msg;try{msg=(await error.context.clone().json()).error;}catch{}throw Error(msg||'Falha ao enviar. Confira a conexão e tente novamente.');}
  return data;
 }
 form.onsubmit=async event=>{
  event.preventDefault();const v=view;if(!v||v.canManage||busy)return;
  const sid=student.value,title=form.elements.title.value,message=form.elements.message.value,files=[...form.elements.files.files],captured=[...photos];
  busy=true;controls();let sent=0;
  async function send(blob){
   if(!live(v))throw Error('Envio interrompido.');const body=new FormData();body.append('photo',blob,'pagina.jpg');body.append('title',title||'Página do caderno');body.append('message',message);
   note('Enviando página '+(sent+1)+'…');await invoke({lesson:v.lesson.id,student:sid},body);sent++;if(live(v))await refresh(v);
  }
  try{
   for(const photo of captured)await send(photo);
   for(const file of files)for await(const page of prepareFiles(file))await send(page);
   if(live(v)){discard();note(sent===1?'Página recebida. A correção aparecerá aqui.':sent+' páginas recebidas. Acompanhe as correções abaixo.');}
  }catch(e){if(live(v))note((sent?sent+' página(s) recebida(s). ':'')+(e.message||'Falha no envio.'));}
  finally{if(live(v)){busy=false;controls();if(sent&&$('notebook-archive').open)reloadArchive(v);}}
 };
 $('page-results').onclick=async event=>{
  const btn=event.target.closest('button'),v=view;if(!btn||!v)return;btn.disabled=true;
  try{if(btn.dataset.retry){await invoke({retry:btn.dataset.retry},{});if(live(v))await refresh(v);}
   else if(btn.dataset.photo){const id=btn.dataset.photo;const {data,error}=await db.storage.from('online-classwork').createSignedUrl(id+'/original/'+id+'-pagina.jpg',90);
    if(error)throw error;if(!live(v))return;
    const d=doc.createElement('dialog');d.className='notebook-camera';const img=doc.createElement('img');img.src=data.signedUrl;img.alt='Foto da página enviada';img.style.width='100%';const close=doc.createElement('button');close.textContent='Fechar';close.onclick=()=>d.close();d.append(close,img);doc.body.append(d);d.onclose=()=>d.remove();life.signal.addEventListener('abort',()=>{if(d.open)d.close();},{once:true});d.showModal();}
  }catch(e){if(live(v))note(e.message||'Não foi possível abrir a página.');}finally{btn.disabled=false;}
 };
 $('notebook-archive').ontoggle=()=>{if(view&&$('notebook-archive').open)reloadArchive(view);};
 return {open,dispose};
}

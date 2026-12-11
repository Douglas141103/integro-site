const labels = {
  iniciou_sem_ajuda: 'Iniciou a leitura das questões por conta própria?',
  releu: 'Releu algum enunciado antes de responder?',
  tentou_outra_estrategia: 'Tentou outra estratégia quando encontrou dificuldade?',
  explicou: 'Explicou como chegou a alguma resposta?',
  pediu_ajuda: 'Pediu ajuda para entender uma instrução?',
  fez_pausa: 'Fez alguma pausa durante a avaliação?'
};
const mode = value => value === 'presencial' ? 'Presencial' : 'Em casa';
const status = row => row.entregue ? 'Entregue' : row.fim ? 'Aguardando envio' : row.inicio ? 'Em andamento' : 'Aguardando início';
const date = value => value ? new Date(value).toLocaleString('pt-BR',{timeZoneName:'short'}) : 'Ainda não registrado';
const fold = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function el(tag,text,cls){
  const node=document.createElement(tag);
  if (text!=null) node.textContent=text;
  if (cls) node.className=cls;
  return node;
}
function button(title,fn){
  const node=el('button',title,'btn-secondary');node.type='button';node.onclick=fn;return node;
}
function appendSection(parent,title){
  const section=el('section');section.append(el('h4',title));parent.append(section);return section;
}
function duration(a,b){
  if(!a || !b)return 'Disponível após o encerramento';
  const seconds=Math.max(0,Math.floor((Date.parse(b)-Date.parse(a))/1000));
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(v=>String(v).padStart(2,'0')).join(':');
}
export function mount(panel,client){
  const get=id=>panel.querySelector('#diag-'+id);
  const form=get('form'),list=get('list'),detail=get('detail');
  let rows=[],selected=null,serial=0,listSerial=0,photoSerial=0,photoURL='',loaded=false;
  let createID=crypto.randomUUID();
  const say=t=>{get('status').textContent=t};
  async function rpc(name,args){
    const {data,error}=await client.rpc('diagnosticos_gestao_'+name,args);
    if(error)throw error;return data;
  }
  function releasePhoto(){photoSerial++;if(photoURL)URL.revokeObjectURL(photoURL);photoURL=''}
  function renderList(){
    list.replaceChildren();const search=fold(get('search').value),mod=get('mode').value;
    const matches=rows.filter(r=>(!mod || r.modalidade===mod) && fold([r.aluno,r.titulo].join(' ')).includes(search));
    if(!matches.length){list.append(el('p',rows.length?'Nenhuma aplicação corresponde à busca.':'Ainda não há diagnósticos nesta escola.'));return}
    for(const row of matches){
      const b=button('',()=>open(row.ficha,true));b.className='diag-row';
      b.setAttribute('aria-pressed',String(selected===row.ficha));
      b.append(el('strong',row.aluno||'Aluno ainda não identificado'),el('span',row.titulo+' · '+mode(row.modalidade)+' · '+status(row)));
      list.append(b);
    }
  }
  async function reload(){
    const request=++listSerial;say('Consultando aplicações…');
    try{const data=await rpc('lista');if(request!==listSerial)return;rows=data||[];loaded=true;renderList();say('');
      if(selected)await open(selected,false);
    }catch{if(request===listSerial)say('Não foi possível carregar as aplicações. Use Atualizar para tentar novamente.')}
  }
  async function open(id,focus){
    selected=id;const request=++serial;releasePhoto();renderList();
    detail.hidden=false;detail.textContent='Abrindo ficha…';
    try{
      const d=await rpc('ficha',{p_ficha:id});if(request!==serial)return;
      if(!d){detail.textContent='Ficha indisponível para esta escola.';return}
      detail.replaceChildren();const title=el('h3',d.aluno||'Aplicação');detail.append(title,el('p',d.titulo+' · '+mode(d.modalidade)+' · '+status(d)));
      if(focus){title.tabIndex=-1;title.focus()}
      const info=el('dl');detail.append(info);
      const pair=(a,b)=>info.append(el('dt',a),el('dd',b));
      if(d.previsto && d.previsto!==d.aluno)pair('Nome na ficha',d.previsto);
      if(d.responsavel)pair('Responsável',d.responsavel);
      if(d.nascimento)pair('Nascimento',d.nascimento.split('-').reverse().join('/'));
      pair('Início',date(d.inicio));pair('Fim da prova',date(d.fim));pair('Tempo de prova',duration(d.inicio,d.fim));pair('Entrega',date(d.entregue));
      if(!d.entregue){
        const box=appendSection(detail,'Aplicação');
        const linkButton=button('Acessar link da aplicação',async()=>{
          linkButton.disabled=true;
          try{const key=await rpc('convite',{p_ficha:id});if(request!==serial)return;
            if(!key){box.append(el('p','Use o QR já entregue à família.'));return}
            const url=new URL('/diagnostico/entrada-7-ano/',location.origin);url.hash=key;
            const a=el('a','Abrir aplicação','app-link');a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';
            const copy=button('Copiar link',async()=>{try{await navigator.clipboard.writeText(url.href);say('Link copiado.')}catch{say('Use a opção de copiar endereço do link Abrir aplicação.')}});
            box.append(a,document.createTextNode(' '),copy);linkButton.hidden=true;
            if(typeof window.qrcode==='function'){
              const qr=window.qrcode(0,'M');qr.addData(url.href);qr.make();
              const image=el('img');image.alt='QR para abrir esta aplicação';image.width=180;image.height=180;
              image.src=qr.createDataURL(6,24);
              const save=el('a','Baixar QR da aplicação');save.href=image.src;save.download='QR da aplicação.gif';
              const line=el('p');line.append(image);box.append(line,save);
            }
          }catch{say('Falha ao consultar o link. Tente novamente.')}finally{linkButton.disabled=false}
        });box.append(linkButton);
      }
      const obs=appendSection(detail,'Observações da aplicação');
      if(Array.isArray(d.observacoes?.itens)){
        const answers=el('ul',null,'answer-list');
        d.observacoes.itens.forEach((key,i)=>{const li=el('li');li.append(document.createTextNode((labels[key]||key)+' '),el('strong',d.observacoes.marcas?.[i]||'Sem resposta'));answers.append(li)});
        obs.append(answers);
        if(d.observacoes.nota)obs.append(el('p',d.observacoes.nota,'text-note'));
      }else obs.append(el('p','O questionário ainda não foi enviado.'));
      const photos=appendSection(detail,'Folhas e rascunho');
      photos.append(el('p',d.fotos.length+' de '+(d.folhas+1)+' fotos recebidas.'));
      const controls=el('div',null,'photo-controls'),label=el('label','Selecionar folha'),select=el('select');
      const received=new Set(d.fotos);
      for(let i=1;i<=d.folhas+1;i++){
        const file=String(i).padStart(2,'0')+'.jpg';
        select.add(new Option((i===d.folhas+1?'Rascunho':'Folha '+i)+(received.has(file)?'':' · pendente'),String(i)));
      }
      const first=d.fotos[0];if(first)select.value=String(Number(first.slice(0,2)));
      label.append(select);controls.append(label);photos.append(controls);
      const content=el('div');photos.append(content);
      async function showPhoto(){
        releasePhoto();const nonce=photoSerial;const index=Number(select.value);
        const name=index===d.folhas+1?'Rascunho':'Folha '+index,file=String(index).padStart(2,'0')+'.jpg';
        content.replaceChildren();const page=d.habilidades?.[index-1];
        if(page?.disciplina)content.append(el('p',page.disciplina));
        const skills=Array.isArray(page)?page:page?.questoes;
        if(Array.isArray(skills) && skills.length){
          const ol=el('ol');skills.forEach(x=>ol.append(el('li',x)));content.append(el('h5','Habilidades por questão'),ol);
        }
        const message=el('p',received.has(file)?'Carregando foto…':'Foto ainda não recebida.');content.append(message);
        if(!received.has(file))return;
        try{
          const {data,error}=await client.storage.from('ingresso7-fotos').download(id+'/'+file);
          if(nonce!==photoSerial || request!==serial)return;if(error)throw error;
          photoURL=URL.createObjectURL(data);const link=el('a',null,'photo-open');
          link.href=photoURL;link.target='_blank';link.rel='noopener';link.setAttribute('aria-label','Ampliar '+name);
          const image=el('img');image.src=photoURL;image.alt=name+' da avaliação';link.append(image);
          const download=el('a','Baixar foto');download.href=photoURL;download.download=name+'.jpg';
          message.remove();content.append(link,download);
        }catch{if(nonce===photoSerial){message.textContent='Não foi possível abrir a foto. ';message.append(button('Tentar novamente',showPhoto))}}
      }
      select.onchange=showPhoto;await showPhoto();
    }catch{if(request===serial)detail.textContent='Não foi possível abrir a ficha. Use Atualizar para tentar novamente.'}
  }
  get('search').oninput=renderList;get('mode').onchange=renderList;
  get('reload').onclick=reload;get('new').onclick=()=>{form.hidden=false;form.elements.aluno.focus()};
  get('cancel').onclick=()=>{form.hidden=true};
  form.onsubmit=async event=>{
    event.preventDefault();const send=form.querySelector('[type=submit]');if(send.disabled)return;send.disabled=true;
    const f=new FormData(form);const raw=String(f.get('habilidades')||'').trimEnd();
    const skills=raw?raw.split(/\r?\n/).map(line=>{
      const split=line.indexOf('>');
      return {disciplina:split<0?'':line.slice(0,split).trim(),
        questoes:line.slice(split+1).split('|').map(x=>x.trim()).filter(Boolean)};
    }):null;
    try{const id=await rpc('criar',{p_ficha:createID,p_aluno:f.get('aluno').trim(),p_titulo:f.get('titulo').trim(),p_modalidade:f.get('modalidade'),
      p_folhas:Number(f.get('folhas')),p_responsavel:f.get('responsavel').trim()||null,p_nascimento:f.get('nascimento')||null,p_habilidades:skills});
      createID=crypto.randomUUID();form.reset();form.hidden=true;get('search').value='';get('mode').value='';selected=id;await reload();
    }catch(e){say(e.message?.includes('habilidades')?e.message:'Não foi possível criar a ficha. Confira os campos e tente novamente.')}
    finally{send.disabled=false}
  };
  document.getElementById('diag-link').addEventListener('click',()=>{if(!loaded)reload()});
  if(location.hash==='#painel-diagnosticos'||panel.classList.contains('active'))reload();
  window.addEventListener('pagehide',releasePhoto);
}

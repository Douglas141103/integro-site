import {prepareBoardDocument} from './board-document.mjs?v=20261221-print1';

const supported = ['image/png','image/jpeg','image/webp'];

// Clipboard event items must be read synchronously while the paste event is active.
export function pastedImage(data){
  const files=Array.from(data?.files||[]);
  for(const file of files)if(supported.includes(file.type))return file;
  const items=Array.from(data?.items||[]).filter(i=>i.kind==='file'&&i.type.startsWith('image/'));
  for(const item of items){
    if(!supported.includes(item.type))continue;
    const file=item.getAsFile();
    if(file)return file;
  }
  return files.find(file=>file.type.startsWith('image/'))||items[0]?.getAsFile()||null;
}

async function clipboardImage(win){
  if(!win.navigator.clipboard?.read)throw Error('Use a opção Colar no campo de texto ou escolha a imagem nos arquivos.');
  const items=await win.navigator.clipboard.read();
  for(const item of items){
    const type=supported.find(t=>item.types.includes(t));
    if(type)return item.getType(type);
  }
  throw Error('Nenhuma imagem encontrada. Copie o print e tente de novo ou escolha um arquivo.');
}

async function prepareImage(file,doc){
  if(!file||!supported.includes(file.type)||!file.size||file.size>10*1024*1024)
    throw Error('Escolha uma imagem JPG, PNG ou WebP de até 10 MB.');
  const win=doc.defaultView,image=new win.Image(),url=win.URL.createObjectURL(file);
  try{
    image.src=url;await image.decode();
    const canvas=doc.createElement('canvas');
    // Preserve the resolution of text and symbols before reducing the image size.
    for(const [side,quality] of [[1920,.92],[1600,.86],[1440,.78],[1100,.75],[800,.7],[600,.64]]){
      const ratio=Math.min(1,side/Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));
      canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
      const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const jpg=canvas.toDataURL('image/jpeg',quality);
      if(jpg.startsWith('data:image/jpeg;base64,/9j/')&&jpg.length<=300000)return jpg;
    }
    throw Error('Recorte a imagem para mostrar somente o exercício.');
  }finally{win.URL.revokeObjectURL(url);}
}

export function mountImageInput(panel,{signal,changed,refresh}){
  const doc=panel.ownerDocument,win=doc.defaultView,host=panel.querySelector('[data-photo]');
  const prompt=panel.querySelector('[data-prompt]');
  const board=panel.closest('#board-panel')||panel;
  host.innerHTML=`
    <strong>Print ou foto</strong>
    <div class="image-buttons">
      <button type="button" data-paste>Colar print</button>
      <button type="button" class="secondary" data-browse>Escolher imagem</button>
    </div>
    <input hidden data-file type="file" accept="image/jpeg,image/png,image/webp">
    <p data-tip>Use Ctrl+V ou ⌘V no campo acima. No celular, você também pode escolher um print da galeria.</p>
    <img data-thumb hidden alt="Imagem selecionada para a IA">
    <div class="image-buttons" data-options hidden>
      <button type="button" data-crop class="secondary">Recortar</button>
      <button type="button" data-remove class="secondary">Remover</button>
    </div>
    <p data-notice role="status"></p>`;
  const el=name=>host.querySelector('[data-'+name+']');
  const file=el('file'),thumb=el('thumb'),notice=el('notice'),ev={signal};
  let active=false,source=null,jpeg=null,busy=false,seq=0,cropLife;
  function update(){
    el('paste').disabled=el('browse').disabled=el('crop').disabled=busy;
    el('options').hidden=thumb.hidden=!jpeg;
    if(jpeg)thumb.src=jpeg;else thumb.removeAttribute('src');
    file.value='';
    refresh();
  }
  function clear(){
    ++seq;cropLife?.abort();cropLife=null;busy=false;source=null;jpeg=null;notice.textContent='';
    update();
  }
  function attach(original,dataUrl){
    source=original;jpeg=dataUrl;changed();
    notice.textContent='Confira a imagem. Ela só será enviada à IA quando você pedir a resolução.';
  }
  async function load(getFile){
    if(!active||signal.aborted)return;
    const id=++seq;busy=true;notice.textContent='Preparando imagem…';update();
    try{
      const original=await getFile();
      if(id!==seq)return;
      const result=await prepareImage(original,doc);
      if(id===seq)attach(original,result);
    }catch(e){
      if(id!==seq)return;
      const blocked=['NotAllowedError','SecurityError','NotFoundError'].includes(e.name);
      const message=blocked?'O navegador não liberou a leitura. Cole no campo acima ou escolha um arquivo.':
        e.name==='Error'?e.message:'Não foi possível abrir a imagem. Tente outro print.';
      notice.textContent=message+(jpeg?' A imagem anterior foi mantida.':'');
      if(!jpeg)prompt.focus();
    }finally{if(id===seq){busy=false;update();}}
  }
  board.addEventListener('paste',event=>{
    if(!active||event.defaultPrevented||panel.closest('[hidden]')||cropLife)return;
    if(event.target!==prompt&&event.target.closest?.('textarea,input,[contenteditable]'))return;
    const blob=pastedImage(event.clipboardData);
    if(!blob)return; // Leave ordinary text paste to the browser.
    event.preventDefault();
    load(()=>blob);
  },ev);
  el('paste').addEventListener('click',()=>load(()=>clipboardImage(win)),ev);
  el('browse').addEventListener('click',()=>file.click(),ev);
  file.addEventListener('change',()=>{
    const original=file.files[0];
    if(original)load(()=>original);
  },ev);
  el('remove').addEventListener('click',()=>{clear();changed();prompt.focus();},ev);
  el('crop').addEventListener('click',async()=>{
    if(!active||busy||!source)return;
    const id=++seq;busy=true;update();cropLife=new win.AbortController();
    try{
      const result=await prepareBoardDocument(source,{purpose:'ai',host:doc.fullscreenElement||doc.body,signal:cropLife.signal});
      if(id===seq&&result)attach(source,result.dataUrl);
    }catch{
      if(id===seq)notice.textContent='Não foi possível recortar. A imagem anterior foi mantida.';
    }finally{if(id===seq){busy=false;cropLife=null;update();}}
  },ev);
  signal.addEventListener('abort',()=>{++seq;cropLife?.abort();source=jpeg=null;},{once:true});
  return {
    setActive(value){active=value;host.hidden=!value;clear();},
    get image(){return jpeg;},
    get busy(){return busy;}
  };
}

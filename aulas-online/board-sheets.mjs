// Teacher navigation controls one shared sheet for the room. Drafts stay on their author's device.
export function mountSheets(root,{model,go,zipSync,render,readDraft}){
 const doc=root.ownerDocument,win=doc.defaultView,teacher=model.self.isTeacher;
 const bar=doc.createElement('div');
 bar.className='board-sheets';bar.setAttribute('role','group');bar.setAttribute('aria-label','Folhas do quadro');
 bar.innerHTML=`<span data-count role="status"></span>`;
 if(teacher)bar.insertAdjacentHTML('beforeend',`
  <div class="sheet-buttons">
   <button type="button" class="secondary" data-prev aria-label="Folha anterior">‹</button>
   <select data-page aria-label="Ir para a folha"></select>
   <button type="button" class="secondary" data-next aria-label="Próxima folha">›</button>
   <button type="button" data-new>+ Nova folha</button>
  </div>
  <button type="button" class="secondary" data-pack>Salvar todas (.zip)</button>
  <small data-note role="status"></small>`);
 root.querySelector('.board-heading').after(bar);
 const at=k=>bar.querySelector('[data-'+k+']');
 const drafts=new Map();
 let last=model.sheet,busy=false,closed=false;
 function navigate(index){
  if(index!==model.sheet)go(index);
  at('page').value=String(model.sheet);
 }
 function update(){
  const changed=last!==model.sheet;
  if(changed){
   const draft=readDraft();
   if(draft)drafts.set(last,draft);else drafts.delete(last);
   last=model.sheet;
  }
  const count=model.sheetCount;
  const label='Folha '+model.sheet+' de '+count;
  if(at('count').textContent!==label)at('count').textContent=label;
  if(teacher){
   const select=at('page');
   if(count!==select.options.length){
    select.replaceChildren();
    for(let i=1;i<=count;i++)select.add(new win.Option('Folha '+i,String(i)));
   }
   if(select.value!==String(model.sheet))select.value=String(model.sheet);
   const available=model.ready&&(model.isCoordinator||model.coordinatorSheets);
   select.disabled=!available||count===1;
   at('prev').disabled=!available||model.sheet===1;
   at('next').disabled=!available||model.sheet===count;
   at('new').disabled=!available||count>=100;
   at('pack').hidden=count<2||!zipSync;
   at('pack').disabled=!model.ready||busy||model.sheets.size<count-1;
   if(!busy&&(changed||at('note').dataset.initial==='yes'||!at('note').textContent)){
    at('note').dataset.initial='yes';
    const message=model.sheets.size<count-1?'Sincronizando as outras folhas…':count>=100?'Limite de 100 folhas. Salve a cópia da aula.':'As folhas ficam nesta aula. Salve uma cópia antes de sair.';
    if(at('note').textContent!==message)at('note').textContent=message;
   }
  }
  return changed;
 }
 function takeDraft(){
  const saved=drafts.get(last);drafts.delete(last);return saved;
 }
 async function saveAll(){
  if(busy||at('pack').disabled)return;
  busy=true;update();
  const note=at('note');note.dataset.initial='no';
  try {
   // Pin the current image data and the display list before the first asynchronous decode.
   const pages=Array.from({length:model.sheetCount},(_,i)=>{
    const page=model.sheetAt(i+1),draft=i+1===model.sheet?readDraft():drafts.get(i+1);
    return {paper:page.paper,board:page.board.slice(),draft:draft?.action};
   });
   const files={},canvas=doc.createElement('canvas'),source=root.querySelector('#board-canvas');
   canvas.width=source.width;canvas.height=source.height;
   for(const [index,page] of pages.entries()){
    if(closed)return;
    note.textContent='Preparando folha '+(index+1)+' de '+pages.length+'…';
    let background=null;
    if(page.paper){background=new win.Image();background.src=page.paper.dataUrl;await background.decode();}
    if(page.draft)page.board.push({action:page.draft});
    render(canvas.getContext('2d'),page.board,background);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob)throw Error('png');
    files['Folha-'+String(index+1).padStart(2,'0')+'.png']=new Uint8Array(await blob.arrayBuffer());
   }
   if(closed)return;
   const link=doc.createElement('a'),url=win.URL.createObjectURL(new win.Blob([zipSync(files,{level:0})],{type:'application/zip'}));
   link.download='Quadro-da-aula.zip';link.href=url;link.click();win.setTimeout(()=>win.URL.revokeObjectURL(url),30000);
   note.textContent='Arquivo preparado com '+pages.length+' folhas. Confira o download antes de sair.';
  }catch{note.textContent='Falha ao preparar a cópia. Tente de novo ou salve cada folha em separado.';}
  finally{busy=false;if(!closed)update();}
 }
 if(teacher){
  at('new').onclick=()=>navigate(model.sheetCount+1);
  at('prev').onclick=()=>navigate(model.sheet-1);
  at('next').onclick=()=>navigate(model.sheet+1);
  at('page').onchange=()=>navigate(Number(at('page').value));
  at('pack').onclick=saveAll;
 }
 update();
 return {update,takeDraft,dispose(){closed=true;drafts.clear();bar.remove();}};
}

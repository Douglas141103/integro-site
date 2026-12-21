// Keep the camera's native aspect ratio. The same capture path is used when
// turning video on manually and when preparing a private countdown stream.
function lens(track){
 try{
  const range=track.getCapabilities?.().zoom;
  const value=track.getSettings?.().zoom;
  if(range&&Number.isFinite(range.min)&&Number.isFinite(range.max)&&
     range.max>range.min&&Number.isFinite(value)&&track.applyConstraints){
   return {...range,value};
  }
 }catch{/* Some browsers expose no lens controls. */}
 return null;
}

async function zoomTo(track,value){
 await track.applyConstraints({advanced:[{zoom:value}]});
 return lens(track);
}

export async function openCamera(devices){
 const video={width:{ideal:640},resizeMode:{ideal:'none'},frameRate:{ideal:15,max:15}};
 let stream;
 try{
  stream=await devices.getUserMedia({audio:false,video});
 }catch(error){
  if(error.name!=='OverconstrainedError')throw error;
  stream=await devices.getUserMedia({audio:false,video:{width:{ideal:640},frameRate:{ideal:15}}});
 }
 const track=stream.getVideoTracks()[0];
 if(track){
  const range=lens(track);
  // Only use controls already available to this camera, without requesting PTZ access.
  if(range&&range.value>range.min){
   try{await zoomTo(track,range.min);}catch{/* Keep the native frame. */}
  }
 }
 return stream;
}

const storageKey='integro:self-preview:v1';
function preferredSize(){
 try{
  const saved=Number(localStorage.getItem(storageKey));
  if(saved>=60&&saved<=100)return saved;
 }catch{}
 return 85;
}

export function cameraPanel(videos,video,track){
 const doc=videos.ownerDocument,root=videos.closest('#classroom');
 if(!root)return ()=>{};
 const panel=doc.createElement('details');
 panel.className='camera-framing';
 panel.innerHTML=`<summary>Enquadramento da câmera</summary>
 <div class="framing-controls">
 <div class="framing-lens" hidden>
 <label>Zoom da câmera <input type="range"><output></output></label>
 <p>Afeta a imagem que a turma recebe. Deslize para a esquerda para afastar.</p>
 </div>
 <div class="framing-local">
 <label>Minha prévia <input type="range" min="60" max="100" step="5"><output></output></label>
 <p>Este ajuste muda apenas o tamanho da sua imagem neste aparelho.</p>
 </div></div><p class="framing-status" role="status"></p>`;
 const settings=panel.querySelector('.framing-local input'),size=panel.querySelector('.framing-local output');
 function resize(){
  video.style.setProperty('--self-size',settings.value+'%');
  size.textContent=settings.value+'%';
 }
 settings.value=String(preferredSize());
 settings.oninput=resize;
 settings.onchange=()=>{try{localStorage.setItem(storageKey,settings.value);}catch{}};
 resize();
 const tile=video.parentElement;
 tile.classList.add('camera-self');
 const range=lens(track),note=panel.querySelector('.framing-status');
 if(range){
  const group=panel.querySelector('.framing-lens'),slider=group.querySelector('input'),value=group.querySelector('output');
  group.hidden=false;
  slider.min=String(range.min);slider.max=String(range.max);
  slider.step=String(range.step>0?range.step:'any');
  slider.value=String(range.value);
  function show(){value.textContent=Number(slider.value).toLocaleString('pt-BR',{maximumFractionDigits:2})+'×';}
  show();slider.oninput=show;
  slider.onchange=async()=>{
   if(track.readyState!=='live')return;
   slider.disabled=true;
   const target=Number(slider.value);
   try{
    const actual=await zoomTo(track,target);
    if(!actual||Math.abs(actual.value-target)>Math.max(.001,(range.step||0)/2))throw Error();
    note.textContent='';
   }catch{note.textContent='A câmera não aceitou esse nível de zoom.';}
   finally{
    slider.value=String(lens(track)?.value??range.value);show();slider.disabled=false;
   }
  };
 }else{
  note.textContent='O navegador não oferece controle de zoom para esta câmera.';
 }
 root.querySelector('.room-dock').before(panel);
 return ()=>{panel.remove();tile.classList.remove('camera-self');};
}

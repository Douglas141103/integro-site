// Each pair is an (x,y) coordinate on a writing grid; "/" starts a new pen stroke.
// Multiple hand-drawn forms cover common school lettering, including open and closed forms.
const inkLetters = {
 upper: {
  A: ['18 41 78 / 26 65', '18 41 78 65 26'],
  B: ['18 11 41 62 63 54 24 54 75 76 67 48 18', '11 18 / 11 51 72 63 44 14 / 44 65 76 67 48 18'],
  C: ['71 51 31 12 03 05 16 37 57 77', '72 61 31 12 04 06 27 58 77'],
  D: ['18 11 41 62 73 75 66 47 18', '11 18 / 11 42 63 74 75 66 47 18'],
  E: ['71 11 18 78 / 14 54', '11 18 / 11 71 / 14 64 / 18 78'],
  F: ['18 11 71 / 14 64', '11 18 / 11 71 / 14 54'],
  G: ['72 61 31 12 03 05 16 37 57 76 74 44', '72 60 30 11 03 06 27 48 67 75 45 / 75 78'],
  H: ['11 18 / 71 78 / 14 74', '21 18 / 81 78 / 15 75', '11 18 14 74 71 78'],
  I: ['11 71 / 41 48 / 18 78', '41 48', '21 61 / 41 48 68 / 48 28'],
  J: ['31 71 / 61 66 57 48 28 17 16', '61 66 57 48 28 17 16'],
  K: ['11 18 / 71 14 78', '11 18 / 71 34 14 / 34 78'],
  L: ['11 18 78'],
  M: ['18 11 44 71 78', '18 21 45 71 78'],
  N: ['18 11 78 71', '11 18 / 11 78 71'],
  O: ['41 21 12 03 05 16 27 48 67 76 85 83 72 61 41'],
  P: ['18 11 51 72 73 64 45 15', '11 18 / 11 51 72 74 55 15'],
  Q: ['41 21 12 03 05 16 27 48 67 76 85 83 72 61 41 / 55 89', '71 51 31 12 03 05 16 37 57 76 74 62 51 / 55 88'],
  R: ['18 11 51 72 73 64 45 15 45 78', '11 18 / 11 51 72 74 55 15 / 35 78'],
  S: ['72 61 31 12 13 24 55 76 77 68 38 17', '71 41 22 13 24 44 65 76 67 48 28 17'],
  T: ['11 81 / 41 48'],
  U: ['11 16 27 48 67 76 71', '11 16 27 48 67 76 71 78'],
  V: ['11 48 81'],
  W: ['01 28 44 68 91', '01 27 42 67 91'],
  X: ['11 78 / 71 18'],
  Y: ['11 44 71 / 44 48', '11 44 71 44 48'],
  Z: ['11 71 18 78', '11 71 18 78 / 24 64']
 },
 lower: {
  a: ['65 54 34 15 16 27 47 66 64 67 78', '62 41 21 12 13 24 44 63 61 64 75', '64 44 25 16 27 47 66 64 / 64 68', '23 32 52 63 68 / 64 44 25 16 27 47 66'],
  b: ['21 18 15 34 54 75 76 67 48 28 17', '11 18 / 16 35 54 75 76 67 48 18'],
  c: ['74 63 43 24 15 16 27 48 68 77', '74 53 33 14 05 16 37 57 77'],
  d: ['64 44 25 16 27 47 66 71 68 78', '64 44 25 16 27 47 66 / 71 68'],
  e: ['15 65 64 53 33 14 06 17 38 58 77','15 35 65 64 53 33 14 15 16 27 48 68 77'],
  f: ['71 60 40 31 28 / 04 64','71 50 31 23 28 / 04 64'],
  g: ['64 44 25 16 27 47 66 64 69 59 39 28', '64 44 25 16 27 47 66 / 64 68 59 39 28','63 43 24 15 26 46 65 63 68 59 39 28'],
  h: ['21 18 15 34 54 65 68', '11 18 / 15 34 54 65 68'],
  i: ['45 48 / 42', '35 38 48 / 32', '44 48 / 41'],
  j: ['64 68 59 39 28 / 61', '54 58 49 29 18 / 51'],
  k: ['21 18 / 65 26 68','11 18 / 64 16 68'],
  l: ['41 48','41 37 48 58','38 32 41 52 53 44 35 26 27 38 58'],
  m: ['14 18 15 24 34 45 48 45 54 64 75 78', '14 18 / 15 24 34 45 48 / 45 54 64 75 78'],
  n: ['14 18 15 34 54 65 68', '14 18 / 16 35 54 65 68'],
  o: ['43 24 15 16 27 48 67 76 75 64 43','64 43 24 15 16 27 48 67 76 65 64'],
  p: ['23 19 25 34 54 65 66 57 37 26', '23 19 / 25 34 54 65 66 57 37 26','22 19 / 24 33 53 64 65 56 36 25'],
  q: ['64 43 24 15 26 46 65 63 69 79', '63 43 24 15 26 46 65 / 63 69'],
  r: ['24 28 25 44 64', '21 28 25 44 64', '24 28 / 26 44 54 65','14 18 15 34 54 65'],
  s: ['64 53 33 24 25 45 66 67 58 38 17','64 43 23 14 25 46 66 67 48 28 17'],
  t: ['41 37 48 68 / 14 64','41 47 58 68 / 14 64','41 48 / 14 64'],
  u: ['14 17 28 48 67 64 68 78', '14 16 27 47 66 64 / 64 68'],
  v: ['14 48 74'],
  w: ['04 28 45 68 84'],
  x: ['14 68 / 64 18'],
  y: ['13 16 27 47 66 63 68 59 39 28','13 46 73 / 73 39 29','13 46 73 39'],
  z: ['13 73 18 78','13 73 18 78 / 25 65']
 },
 digits: {
  0: ['41 21 12 04 05 16 27 48 67 76 85 83 72 61 41','41 21 12 04 05 16 27 48 67 76 85 83 72 61 41 / 66 22'],
  1: ['23 41 48','23 41 48 / 28 68','41 48'],
  2: ['13 22 31 51 62 63 54 18 78','12 31 51 72 73 64 18 78'],
  3: ['12 31 51 72 63 44 34 54 75 76 67 48 28 17','11 71 44 64 75 76 67 48 28 17'],
  4: ['61 15 85 / 61 68','21 15 85 / 61 68','51 15 75 / 51 58'],
  5: ['71 21 14 34 54 75 76 67 48 28 17','71 21 13 34 54 75 76 67 48 28 17'],
  6: ['71 51 32 13 05 16 27 48 67 76 75 64 44 25 16','51 32 13 05 16 27 48 67 76 75 64 44 25 16'],
  7: ['11 71 28','11 71 38 / 25 65'],
  8: ['42 31 12 13 24 55 76 77 68 38 17 16 25 54 73 72 61 42','41 21 12 13 24 65 76 77 68 38 17 16 25 64 73 72 61 41'],
  9: ['65 44 24 13 12 31 51 72 74 68 58','62 51 31 12 13 24 44 65 62 68','62 51 31 12 13 24 44 65 / 62 78']
 }
};

function inkPath(definition){
 return definition.split('/').map(line=>line.trim().split(/\s+/).map(pair=>[Number(pair[0]),Number(pair[1])]));
}
function inkBounds(strokes){
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
 for(const stroke of strokes)for(const [x,y] of stroke){left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);}
 return {left,top,right,bottom,width:right-left,height:bottom-top};
}
function inkDescriptor(strokes){
 const box=inkBounds(strokes),span=Math.max(box.width,box.height);
 if(!(span>0))return null;
 const cx=(box.left+box.right)/2,cy=(box.top+box.bottom)/2;
 const sx=.2*span+.8*box.width,sy=.2*span+.8*box.height,step=.055;
 const points=[];let dots=0;
 for(const stroke of strokes){
  const xy=stroke.map(([x,y])=>[(x-cx)/sx,(y-cy)/sy]);
  const lengths=[0];
  for(let i=1;i<xy.length;i++)lengths.push(lengths[i-1]+Math.hypot(xy[i][0]-xy[i-1][0],xy[i][1]-xy[i-1][1]));
  const length=lengths[lengths.length-1];
  if(length<.055){points.push([xy[0][0],xy[0][1],0,0]);dots++;continue;}
  const segments=Math.max(2,Math.min(140,Math.round(length/step)));
  let j=1;
  const sampled=[];
  for(let i=0;i<=segments;i++){
   const d=length*i/segments;
   while(j<lengths.length-1&&lengths[j]<=d)j++;
   const fraction=(d-lengths[j-1])/(lengths[j]-lengths[j-1]||1);
   sampled.push([xy[j-1][0]+(xy[j][0]-xy[j-1][0])*fraction,xy[j-1][1]+(xy[j][1]-xy[j-1][1])*fraction]);
  }
  for(let i=0;i<sampled.length;i++){
   const previous=sampled[Math.max(0,i-1)],next=sampled[Math.min(sampled.length-1,i+1)],dx=next[0]-previous[0],dy=next[1]-previous[1],m=Math.hypot(dx,dy)||1;
   points.push([sampled[i][0],sampled[i][1],dx/m,dy/m]);
  }
 }
 return {points,dots,strokes:strokes.length,aspect:Math.log((box.width+.09*span)/(box.height+.09*span))};
}
function inkDistance(a,b){
 // Compare undirected local tangents and coverage in both directions. Stroke order,
 // sampling speed and the location where a closed loop starts do not affect the match.
 function coverage(from,to){
  let total=0;
  for(const p of from){
   let best=Infinity;
   for(const q of to){
    const dx=p[0]-q[0],dy=p[1]-q[1],distance=dx*dx+dy*dy;
    if(distance>=best)continue;
    const dot=p[2]*q[2]+p[3]*q[3];
    const directed=(p[2]||p[3])&&(q[2]||q[3]);
    const cost=distance+(directed ? .010*(1-Math.min(1,dot*dot)):0);
    if(cost<best)best=cost;
   }
   total+=Math.sqrt(best);
  }
  return total/from.length;
 }
 return .5*(coverage(a.points,b.points)+coverage(b.points,a.points))+.019*Math.abs(a.aspect-b.aspect)+.009*Math.abs(a.dots-b.dots)+.003*Math.min(3,Math.abs(a.strokes-b.strokes));
}
const inkModels=new Map();
function inkLibrary(alphabet){
 if(!inkModels.has(alphabet)){
  const entries=Object.entries(inkLetters[alphabet]).flatMap(([char,variants])=>variants.map(v=>({char,model:inkDescriptor(inkPath(v))})));
  inkModels.set(alphabet,entries);
 }
 return inkModels.get(alphabet);
}
function inkRank(strokes,alphabet){
 const sample=inkDescriptor(strokes);
 if(!sample)return [];
 const slantOptions=[-.16,.16].map(slant=>inkDescriptor(strokes.map(stroke=>stroke.map(([x,y])=>[x+y*slant,y]))));
 const costs=new Map();
 for(const {char,model} of inkLibrary(alphabet)){
  let score=inkDistance(sample,model);
  for(const variant of slantOptions)score=Math.min(score,inkDistance(variant,model)+.006);
  if(score<(costs.get(char)??Infinity))costs.set(char,score);
 }
 return [...costs].sort((a,b)=>a[1]-b[1]).map(([char])=>char);
}
function inkDiacritic(strokes){
 if(strokes.length<2)return null;
 const whole=inkBounds(strokes),height=whole.height;
 if(!(height>0))return null;
 for(let i=0;i<strokes.length;i++){
  const mark=strokes[i],box=inkBounds([mark]),rest=strokes.filter((_,j)=>i!==j),body=inkBounds(rest);
  if(body.width<height*.12||box.width<height*.07||box.width>body.width*1.2||box.height>height*.35)continue;
  const mid=(box.left+box.right)/2;
  if(mid<body.left-body.width*.2||mid>body.right+body.width*.2)continue;
  if(box.top>=body.bottom-height*.055&&box.bottom>body.bottom+height*.10)return {mark:'\u0327',letters:'c',rest};
  if(box.bottom>body.top+height*.03||box.top>=body.top-height*.055)continue;
  const sorted=[...mark].sort((a,b)=>a[0]-b[0]);
  const first=sorted[0],last=sorted[sorted.length-1],center=(first[0]+last[0])/2;
  const middle=sorted.reduce((v,p)=>Math.abs(p[0]-center)<Math.abs(v[0]-center)?p:v,first);
  if(box.height>height*.07&&Math.max(first[1],last[1])-middle[1]>box.height*.60&&Math.abs(last[1]-first[1])<box.height*.65)return {mark:'\u0302',letters:'aeo',rest};
  if(last[1]-first[1]>box.height*.60&&box.height>height*.045)return {mark:'\u0300',letters:'a',rest};
  if(first[1]-last[1]>box.height*.60&&box.height>height*.045)return {mark:'\u0301',letters:'aeiou',rest};
  if(box.width>box.height*1.6)return {mark:'\u0303',letters:'ao',rest};
 }
 return null;
}
// Suggestions are intentionally returned as choices, particularly for visually
// ambiguous shapes such as an unadorned stroke or an unclosed loop.
export function recognizeGlyph(strokes,alphabet='lower'){
 if(!Array.isArray(strokes))return [];
 const cleaned=strokes.slice(0,32).filter(Array.isArray).map(stroke=>stroke.filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]))).filter(s=>s.length);
 if(!cleaned.length)return [];
 const group=['digits','digit','number','numbers','numeric'].includes(alphabet)?'digits':alphabet==='upper'?'upper':'lower';
 const direct=inkRank(cleaned,group);
 if(group==='digits')return direct.slice(0,5);
 const accent=inkDiacritic(cleaned);
 if(!accent)return direct.slice(0,5);
 const base=inkRank(accent.rest,group).slice(0,3);
 const suggested=base.filter(c=>accent.letters.includes(c.toLowerCase())).map(c=>(c+accent.mark).normalize('NFC'));
 return [...new Set([...suggested,...direct])].slice(0,5);
}

// Local geometric recognition uses distances in board pixels to preserve aspect ratio.
const inkPointDistance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function strokeBounds(points){
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
 for(const [x,y] of points){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
 return {left,top,right,bottom,width:right-left,height:bottom-top};
}
function outlineSamples(points,count){
 const positions=[0];
 for(let i=1;i<points.length;i++)positions.push(positions[i-1]+inkPointDistance(points[i-1],points[i]));
 const length=positions.at(-1),samples=[];
 let segment=1;
 for(let n=0;n<count;n++){
  const target=length*n/(count-1);
  while(segment<positions.length-1&&positions[segment]<target)segment++;
  const a=points[segment-1],b=points[segment],t=(target-positions[segment-1])/(positions[segment]-positions[segment-1]||1);
  samples.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
 }
 return {length,samples};
}
function fitInkOutline(samples,kind,angle){
 const cos=Math.cos(angle),sin=Math.sin(angle);
 const rotated=samples.map(([x,y])=>[x*cos+y*sin,y*cos-x*sin]);
 const box=strokeBounds(rotated),cx=(box.left+box.right)/2,cy=(box.top+box.bottom)/2;
 const radii=rotated.map(([x,y])=>kind==='circle'?Math.hypot(x-cx,y-cy):Math.max(Math.abs(x-cx),Math.abs(y-cy)));
 const r=radii.reduce((s,v)=>s+v,0)/radii.length;
 const error=Math.sqrt(radii.reduce((s,v)=>s+(v-r)**2,0)/radii.length)/r;
 return {kind,angle,r,error,cx:cx*cos-cy*sin,cy:cx*sin+cy*cos};
}
export function recognizeShape(points){
 if(!Array.isArray(points)||points.length<4||points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))return null;
 const box=strokeBounds(points),size=Math.max(box.width,box.height);
 if(size<6||Math.min(box.width,box.height)/size<.65||inkPointDistance(points[0],points.at(-1))>size*.34)return null;
 const {length,samples}=outlineSamples(points,72);
 let best=fitInkOutline(samples,'circle',0);
 for(let i=0;i<45;i++){
  const square=fitInkOutline(samples,'square',i*Math.PI/90);
  if(square.error<best.error)best=square;
 }
 const {kind,angle,r,cx,cy,error}=best;
 const perimeter=kind==='square'?8*r:2*Math.PI*r;
 if(error>.105||length/perimeter<.77||length/perimeter>1.35)return null;
 const sectors=new Set(samples.map(([x,y])=>Math.floor((Math.atan2(y-cy,x-cx)+Math.PI)*12/(2*Math.PI))%12));
 if(sectors.size<10)return null;
 const snapped=[];
 if(kind==='circle'){
  for(let i=0;i<=48;i++){const a=i*Math.PI/24;snapped.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}
 }else{
  const a=Math.min(angle,Math.PI/2-angle)<Math.PI/24?0:angle,cos=Math.cos(a),sin=Math.sin(a);
  for(const [dx,dy] of [[-r,-r],[r,-r],[r,r],[-r,r],[-r,-r]])snapped.push([cx+dx*cos-dy*sin,cy+dx*sin+dy*cos]);
 }
 snapped[snapped.length-1]=snapped[0].slice();
 return {kind,points:snapped};
}
function fitToBoard(points,w,h){
 const b=strokeBounds(points),scale=Math.min(1,w/b.width,h/b.height);
 const x=Math.max(0,Math.min(b.left,w-b.width*scale)),y=Math.max(0,Math.min(b.top,h-b.height*scale));
 return points.map(p=>[(x+(p[0]-b.left)*scale)/w,(y+(p[1]-b.top)*scale)/h]);
}
const inkMarkup=`
 <section class="ink-handwriting" aria-label="Reconhecimento de escrita">
  <p class="ink-guide">Escreva letras de forma diretamente no quadro. Deixe um pequeno intervalo entre elas. A prévia aparece quando você pausa.</p>
  <div class="ink-settings">
   <label>Reconhecer <select data-ink="alphabet"><option value="lower">Minúsculas</option><option value="upper">Maiúsculas</option><option value="digits">Números</option></select></label>
   <label class="ink-check"><input type="checkbox" data-ink="auto" checked> Enviar ao quadro após a pausa</label>
  </div>
  <details class="ink-pad-details"><summary>Escrever em uma área ampliada</summary><canvas data-ink="pad" width="360" height="160" aria-label="Área ampliada para escrever uma letra por vez"></canvas></details>
  <div class="ink-compose"><label>Texto reconhecido<input data-ink="text" type="text" maxlength="160" autocomplete="off" placeholder="Escreva ou corrija aqui"></label>
  <button type="button" data-ink="insert">Inserir no quadro</button><button type="button" class="secondary" data-ink="place">Escolher posição</button>
  <button type="button" class="secondary" data-ink="space">Espaço</button><button type="button" class="secondary" data-ink="clear">Limpar rascunho</button></div>
  <div data-ink="choices" class="ink-choices" role="group" aria-label="Alternativas para a última letra"></div>
 </section>
 <p class="ink-shape-guide" hidden>Desenhe um círculo ou quadrado num só traço e feche o contorno. Ao soltar, a forma será alinhada no quadro.</p>
 <p class="ink-status" data-ink="status" role="status" aria-live="polite"></p>`;
export function mountInkTools({host,canvas,tool,canWrite,color,width,publish}){
 const doc=canvas.ownerDocument,win=doc.defaultView;
 host.innerHTML=inkMarkup;host.classList.add('ink-tools');
 const field=name=>host.querySelector('[data-ink="'+name+'"]');
 const pad=field('pad'),text=field('text'),alphabet=field('alphabet'),automatic=field('auto'),choices=field('choices'),status=field('status');
 const panel=host.querySelector('.ink-handwriting'),shapeHelp=host.querySelector('.ink-shape-guide');
 const wrap=doc.createElement('div'),overlay=doc.createElement('canvas');
 wrap.className='ink-board-surface';overlay.className='ink-preview';overlay.setAttribute('aria-hidden','true');
 overlay.width=canvas.width;overlay.height=canvas.height;canvas.before(wrap);wrap.append(canvas,overlay);
 const abort=new win.AbortController(),events={signal:abort.signal};
 let strokes=[],pointer=null,source=null,anchor=null,lastBox=null,replaceRange=null,shape=[],candidates=[],mode=null,enabled=false;
 let convertTimer,sendTimer,disposed=false,placing=false;
 const later=(fn,delay)=>win.setTimeout(fn,delay);
 function stopTimers(){win.clearTimeout(convertTimer);win.clearTimeout(sendTimer);}
 function message(value){status.textContent=value;}
 function line(ctx,points,stroke,lineWidth){
  if(!points.length)return;
  ctx.strokeStyle=stroke;ctx.lineWidth=lineWidth;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(...points[0]);
  for(const p of points.slice(1))ctx.lineTo(...p);
  if(points.length===1)ctx.lineTo(points[0][0]+.15,points[0][1]+.15);
  ctx.stroke();
 }
 function draw(){
  const board=overlay.getContext('2d'),draft=pad.getContext('2d');
  board.clearRect(0,0,overlay.width,overlay.height);draft.clearRect(0,0,pad.width,pad.height);
  if(anchor&&text.value&&mode==='handwriting'){
   board.fillStyle=color();board.font='24px system-ui';board.fillText(text.value,anchor[0],anchor[1],Math.max(1,canvas.width-anchor[0]));
  }
  if(source)for(const stroke of strokes)line(source===pad?draft:board,stroke,source===pad?'#174f3c':color(),source===pad?4:Math.max(2,width()));
  if(shape.length)line(board,shape,color(),Math.max(2,width()));
 }
 function showChoices(list){
  choices.replaceChildren();
  if(!list.length)return;
  const label=doc.createElement('span');label.textContent='Alternativas';choices.append(label);
  for(const symbol of list){const button=doc.createElement('button');button.type='button';button.className='secondary';button.textContent=symbol;button.dataset.glyph=symbol;button.setAttribute('aria-label','Usar '+symbol);choices.append(button);}
 }
 function clearPending(){strokes=[];source=null;pointer=null;shape=[];}
 function clearDraft(){
  stopTimers();clearPending();anchor=null;lastBox=null;replaceRange=null;candidates=[];placing=false;text.value='';showChoices([]);draw();
 }
 function commitGlyph(preferred){
  if(!strokes.length)return false;
  const where=source,raw=strokes.flat();
  candidates=recognizeGlyph(strokes,alphabet.value);
  const s=preferred||candidates[0];
  if(!s){message('Traço indefinido. Escreva uma letra maior ou use o teclado.');clearPending();draw();return false;}
  if(text.value.length>=160){message('O texto atingiu o limite de 160 caracteres.');clearPending();draw();return false;}
  const b=strokeBounds(raw);
  if(where===canvas&&!anchor)anchor=[Math.max(0,Math.min(canvas.width-18,b.left)),Math.max(24,Math.min(canvas.height-2,b.bottom))];
  if(where===canvas)lastBox=b;
  replaceRange=[text.value.length,text.value.length+s.length];text.value+=s;
  clearPending();showChoices(candidates);draw();return true;
 }
 function post(){
  if(disposed||!canWrite()||tool.value!=='handwriting')return;
  win.clearTimeout(convertTimer);win.clearTimeout(sendTimer);
  if(strokes.length)commitGlyph();
  const value=text.value.trim();if(!value){message('Escreva ou digite o texto primeiro.');return;}
  const location=anchor||[canvas.width*.08,canvas.height*.12];
  const sent=publish({type:'text',text:value,position:[location[0]/canvas.width,location[1]/canvas.height],color:color()});
  if(sent===false){message('O texto ficou no rascunho. Tente inserir novamente.');return;}
  clearDraft();message('Texto inserido no quadro.');
 }
 function scheduleSend(){
  win.clearTimeout(sendTimer);
  if(automatic.checked&&anchor&&text.value&&!text.matches(':focus'))sendTimer=later(post,2200);
 }
 function recognizeSoon(){
  win.clearTimeout(convertTimer);
  convertTimer=later(()=>{if(!pointer&&strokes.length){commitGlyph();scheduleSend();}},850);
 }
 function coord(event,surface,b=surface.getBoundingClientRect()){
  return [Math.max(0,Math.min(surface.width,(event.clientX-b.left)/b.width*surface.width)),Math.max(0,Math.min(surface.height,(event.clientY-b.top)/b.height*surface.height))];
 }
 function putPoint(points,p){if(!points.length||inkPointDistance(points.at(-1),p)>.75)points.push(p);
  if(points.length>1024)points.splice(0,points.length,...points.filter((_,i)=>i%2===0));}
 function down(e){
  const surface=e.currentTarget,kind=tool.value;
  if(!canWrite()||pointer||e.button!==0||!e.isPrimary||!['handwriting','shape'].includes(kind)||surface===pad&&kind!=='handwriting')return;
  e.preventDefault();stopTimers();
  const rect=surface.getBoundingClientRect(),p=coord(e,surface,rect);
  if(placing&&kind==='handwriting'&&surface===canvas){anchor=[Math.min(p[0],canvas.width-18),Math.max(24,p[1])];placing=false;post();return;}
  if(kind==='shape'){shape=[p];}
  else{
   if(strokes.length&&source!==surface)commitGlyph();
   if(strokes.length){
    const b=strokeBounds(strokes.flat()),gap=b.height*(b.width<b.height*.22?.9:.25);
    if(p[0]>b.right+Math.max(surface.width*.012,gap))commitGlyph();
   }
   if(surface===canvas&&lastBox&&!strokes.length&&text.value){
    const height=Math.max(12,lastBox.height);
    if(p[1]>lastBox.bottom+height*.75||p[1]<lastBox.top-height*.9)post();
    else if(p[0]>lastBox.right+height*.8&&!text.value.endsWith(' ')&&text.value.length<159)text.value+=' ';
   }
   source=surface;if(strokes.length<32)strokes.push([p]);else {message('Faça uma pausa para concluir a letra.');recognizeSoon();return;}
  }
  pointer={surface,id:e.pointerId,kind,rect};surface.setPointerCapture?.(e.pointerId);draw();
 }
 function move(e){
  if(!pointer||pointer.surface!==e.currentTarget||pointer.id!==e.pointerId)return;
  const points=pointer.kind==='shape'?shape:strokes.at(-1);
  if(!points)return;
  const samples=e.getCoalescedEvents?.()||[];
  for(const ev of samples.length?samples:[e])putPoint(points,coord(ev,pointer.surface,pointer.rect));
  draw();
 }
 function up(e){
  if(!pointer||pointer.surface!==e.currentTarget||pointer.id!==e.pointerId)return;
  const {kind,surface,rect}=pointer;pointer=null;
  if(e.type==='pointercancel'||e.type==='lostpointercapture'){
   if(kind==='shape')shape=[];else{strokes.pop();if(strokes.length)recognizeSoon();}
   draw();return;
  }
  if(kind==='shape'){
   putPoint(shape,coord(e,surface,rect));const result=recognizeShape(shape);shape=[];draw();
   if(!canWrite())return;
   if(!result){message('Forma indefinida. Feche um círculo ou quadrado num só traço.');return;}
   const ok=publish({type:'draw',stroke:crypto.randomUUID(),color:color(),width:width(),points:fitToBoard(result.points,canvas.width,canvas.height)});
   message(ok===false?'Não foi possível enviar a forma.':result.kind==='circle'?'Círculo inserido no quadro.':'Quadrado inserido no quadro.');
  }else{putPoint(strokes.at(-1),coord(e,surface,rect));draw();recognizeSoon();}
 }
 for(const surface of [pad,canvas]){
  surface.addEventListener('pointerdown',down,events);surface.addEventListener('pointermove',move,events);
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(ev,up,events);
 }
 choices.addEventListener('click',e=>{
  const glyph=e.target.closest('button')?.dataset.glyph;if(!glyph||!replaceRange||!canWrite())return;
  const [a,b]=replaceRange;text.value=text.value.slice(0,a)+glyph+text.value.slice(b);replaceRange=[a,a+glyph.length];
  draw();scheduleSend();
 },events);
 field('clear').addEventListener('click',()=>{clearDraft();message('Rascunho limpo.');},events);
 field('space').addEventListener('click',()=>{stopTimers();commitGlyph();if(text.value.length&&text.value.length<160&&!text.value.endsWith(' '))text.value+=' ';replaceRange=null;showChoices([]);draw();},events);
 field('insert').addEventListener('click',post,events);
 field('place').addEventListener('click',()=>{stopTimers();commitGlyph();if(!text.value.trim()){message('Escreva ou digite o texto primeiro.');return;}placing=true;message('Toque no quadro onde o texto deve começar.');},events);
 text.addEventListener('focus',()=>{stopTimers();commitGlyph();},events);
 text.addEventListener('input',()=>{replaceRange=null;showChoices([]);draw();},events);
 text.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();post();}},events);
 alphabet.addEventListener('change',()=>{stopTimers();if(strokes.length){commitGlyph();scheduleSend();}},events);
 automatic.addEventListener('change',scheduleSend,events);
 function update(){
  const next=tool.value,allowed=Boolean(canWrite());
  if(next===mode&&enabled===allowed)return;
  if(mode!==null){
   if(enabled!==allowed)clearDraft();
   else{stopTimers();if(strokes.length)commitGlyph();clearPending();placing=false;}
   message('');
  }
  mode=next;enabled=allowed;host.hidden=!['handwriting','shape'].includes(mode);
  panel.hidden=mode!=='handwriting';shapeHelp.hidden=mode!=='shape';overlay.hidden=host.hidden;
  for(const el of host.querySelectorAll('button,input,select'))el.disabled=!allowed;
  pad.style.touchAction=allowed?'none':'pan-y';
  draw();
  if(!allowed&&!host.hidden)message('Aguarde a permissão do professor para escrever no quadro.');
 }
 tool.addEventListener('change',update,events);update();
 return {update,dispose(){disposed=true;stopTimers();abort.abort();host.replaceChildren();host.hidden=true;wrap.replaceWith(canvas);}};
}

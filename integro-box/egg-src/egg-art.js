import * as T from 'three';
const dir='./assets/egg-art27/';
const images=new Map();
function load(name,ready){
 if(typeof document==='undefined')return;
 if(!images.has(name)){
  const img=document.createElement('img');
  const pending=new Promise(done=>{img.onload=()=>done(img);img.onerror=()=>done(null)});
  images.set(name,pending);img.src=dir+name+'.webp';
 }
 images.get(name).then(img=>{if(img)ready(img)});
}
function texture(image){
 const t=new T.Texture(image);t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;
}
const skies=[0,2,6,3,5,4,4,8,7,6,1,7,4,0,6,8,2,3,4,0,3,5,2,7,5,2,1];
const floors=[0,0,6,4,5,7,7,0,7,3,6,6,5,6,0,3,7,4,7,6,4,5,6];
const sheets=['sky-174d','sky-4b68','sky-2e4e'];
export function panorama(root){
 const u={a:{value:null},b:{value:null},ia:{value:0},ib:{value:0},blend:{value:1},mist:{value:new T.Color()},top:{value:new T.Color()}};
 const mesh=new T.Mesh(new T.SphereGeometry(110,36,20),new T.ShaderMaterial({
  uniforms:u,side:T.BackSide,depthWrite:false,toneMapped:false,
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 d; uniform sampler2D a,b; uniform float ia,ib,blend;uniform vec3 mist,top;
   vec3 sampleView(sampler2D atlas,float row,vec2 p){
    return texture2D(atlas,vec2(p.x,(2.-row+p.y)/3.)).rgb;
   }
   void main(){
    vec3 r=normalize(d);
    float yaw=atan(r.x,-r.z)/6.2831853;
    float x=1.-abs(fract(yaw*2.+.25)*2.-1.);
    float h=asin(clamp(r.y,-1.,1.));
    vec2 p=vec2(x,clamp((h+.076)/.478,.025,.97));
    vec3 c=mix(sampleView(a,ia,p),sampleView(b,ib,p),blend);
    c=mix(mist,c,smoothstep(-.061,.009,h));
    c=mix(c,top,smoothstep(.292,.39,h));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 }));
 mesh.renderOrder=-105;mesh.visible=false;root.add(mesh);
 const atlases=new Map();let target=-1,started=0;
 const draw=(camera,color,zone,quiet)=>{
  mesh.position.copy(camera.position);u.mist.value.copy(color);
  const id=skies[zone]??0;
  if(target!==id){
   target=id;const name=sheets[Math.floor(id/3)];
   load(name,img=>{
    if(target!==id)return;
    if(!atlases.has(name))atlases.set(name,texture(img));
    u.a.value=u.b.value||atlases.get(name);u.ia.value=mesh.visible?u.ib.value:id%3;
    u.b.value=atlases.get(name);u.ib.value=id%3;
    u.top.value.setHex([0x118fdb,0x14104b,0xf38343,0x2d7ab5,0x17103f,0x671931,0x338cb6,0x9c9ceb,0x138de7][id]);
    started=id===1||u.ia.value===1&&u.a.value===atlases.get(sheets[0])?-1000:performance.now();mesh.visible=true;
   });
  }
  u.blend.value=quiet?1:Math.min(1,(performance.now()-started)/520);
 };
 draw.ready=()=>mesh.visible;return draw;
}
const tiles=new Map();
const badges=new WeakMap();
export function tileFloor(o,id,step=7,neutral=false){
 if(!o?.geometry?.parameters)return;
 const {width:w,depth:d}=o.geometry.parameters;
 if(!d||!w)return;
 const material=o.material.clone();o.material=material;
 load('floor'+id,img=>{
  const key=[id,w,d,step,o.position.x%(step*2),o.position.z%(step*2)].join('/');
  if(!tiles.has(key)){
   const map=texture(img);map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
   map.repeat.set(w/step,d/step);
   map.offset.set((o.position.x+step*.34-w/2)/step,(-o.position.z-d/2)/step);
   map.anisotropy=4;tiles.set(key,map);
  }
  material.map=tiles.get(key);material.needsUpdate=true;
  if(neutral)material.color.setHex(typeof neutral==="number"?neutral:0xffffff);
 });
}
export function surfaces(base,zones){
 for(const [i,z] of zones.slice(0,23).entries()){
  z.traverse(o=>{
   if(o.name==='TrackSurface'&&i===0){tileFloor(o,0,8,true);grassVerge(o);}else if(o.name==='TrackSurface')tileFloor(o,floors[i],i===0?8:7,[0xfff7e6,0xfff2db,0xccc6a0,0xffffff,0xffdac9,0xf4d8ff,0xb3a6fc,0xffffe9,0xffcce2,0xebf3c2,0xa4c8f4,0xffefd9,0xbcbbfb,0xffd891,0xffe3d3,0xfffbe9,0xffaded,0xd0fffa,0xb691fb,0xf7fbff,0xffffff,0xffbda1,0xe9c3a1][i]);
   else if(o.geometry?.parameters?.height===.8&&o.geometry.parameters.width>=23&&[0,2,9,13,14,19].includes(i))tileFloor(o,1,6,true);
  });
 }
 base.children.filter(o=>o.geometry?.parameters?.depth===30).forEach(o=>{tileFloor(o,o.geometry.parameters.width===28.5?0:1,8,true);if(o.geometry.parameters.width===28.5)grassVerge(o);});
 const desert=zones[25]?.getObjectByName('EgyptDesert');if(desert)tileFloor(desert,0,12,true);
}
export function countryside(base,zones){
 const sets=[[base,0,-13,17,10],[base,1,12,13,8],[base,2,11,23,10],[base,1,-11,28,10],[base,1,12,40,10],[base,1,-12,44,10],
 [zones[0],1,12,-14,8],[zones[0],2,-15,-22,13],[zones[0],0,16,-34,12],[zones[0],1,-17,-44,10]];
 for(const side of [-1,1]){
  for(let j=0;j<5;j++)sets.push([zones[0],3,side*14.9,-6-9*j,5.6]);
  for(let j=0;j<4;j++)sets.push([base,3,side*10.7,5+6*j,5]);
  for(const zone of [2,9,14])for(let j=0;j<3;j++)sets.push([zones[zone],1,side*17,-48*zone-6-j*17,8+j*1.7]);
 }
 load('farm',img=>{
  const mats=[0,1,2,3].map(i=>{
   const map=texture(img);map.repeat.set(.483,i===3?.217:.478);
   map.offset.set((i%2)*.5+.01,[.524,.519,.008,.11][i]);
   return new T.SpriteMaterial({map,alphaTest:.34,transparent:false,fog:true});
  });
  for(const [p,i,x,z,size] of sets){
   const piece=new T.Sprite(mats[i]);piece.center.set(.5,.05);
   piece.scale.set(size,i===3?size*.45:size,1);piece.position.set(x,0,z);p.add(piece);
  }
 });
}
// Two readable faces over a solid gold-edged arch. All decoration is non-interactive.
export function marquee(parent,width,height,helpers){
 const {group,cyl,box}=helpers,main=group(parent),frame=group(main),art=group(main);
 const shade=new T.Mesh(new T.CircleGeometry(1,40),new T.MeshBasicMaterial({color:0x121032,transparent:true,opacity:.24,depthWrite:false}));
 shade.scale.set(width*.47,.78,1);shade.rotation.x=-Math.PI/2;shade.position.set(0,.042,-.14);parent.add(shade);
 main.name='Totem Feliz 2027';main.scale.set(width,height,1);
 const sh=new T.Shape();
 sh.moveTo(-.37,.30);sh.lineTo(-.44,.54);sh.lineTo(-.32,.76);sh.lineTo(-.20,.83);sh.lineTo(0,.946);
 sh.lineTo(.20,.83);sh.lineTo(.32,.76);sh.lineTo(.44,.54);sh.lineTo(.37,.30);sh.lineTo(.28,.26);
 sh.bezierCurveTo(.25,.493,-.25,.493,-.28,.26);sh.closePath();
 const thick=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:.31,steps:1,bevelSize:.007,bevelThickness:.02,bevelSegments:2}),new T.MeshStandardMaterial({color:0xb37c26,roughness:.38,metalness:.31}));
 thick.position.z=-.155;frame.add(thick);
 for(const s of [-1,1]){
  const stem=group(frame,.337*s,0,0);stem.scale.set(1/width,1/height,1);
  cyl(stem,width*.047,width*.054,height*.365,0x152853,0,.1825*height,0,16);
  for(const y of [.035,.085,.297,.34])cyl(stem,width*.059,width*.059,height*.025,0xffc954,0,height*y,0,16);
  box(stem,width*.16,height*.037,.9,0xa56620,0,.0185*height,0);
 }
 main.visible=false;
 load('totem',img=>{
  const map=texture(img);map.anisotropy=4;
  const mat=new T.MeshBasicMaterial({map,alphaTest:.49,toneMapped:false,fog:false});
  for(const s of [-1,1]){
   const sign=new T.Mesh(new T.PlaneGeometry(1,1),mat);
   sign.position.set(0,.5,s*.184);sign.rotation.y=s<0?Math.PI:0;art.add(sign);
  }
  main.visible=true;
 });
 return main;
}
export function packBadge(pack){
 if(typeof document==='undefined')return;
 const plate=new T.Mesh(new T.CircleGeometry(.088,24),new T.MeshBasicMaterial({toneMapped:false}));
 plate.visible=false;plate.position.set(0,-.112,.256);pack.add(plate);
 load('shell5',img=>{if(!badges.has(img))badges.set(img,texture(img));plate.material.map=badges.get(img);plate.material.needsUpdate=true;plate.visible=true;});
}

// The pasture blends into the edges of the actual moving slabs. No overlay bridges a fissure.
function grassVerge(o){
 const m=o.material;
 load('floor1',img=>{
  if(!tiles.has('verge')){
   const t=texture(img);t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.anisotropy=2;tiles.set('verge',t);
  }
  m.onBeforeCompile=program=>{
   program.uniforms.edgeGrass={value:tiles.get('verge')};
   program.vertexShader='varying vec2 meadowXZ;\n'+program.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n meadowXZ=(modelMatrix*vec4(position,1.)).xz;');
   program.fragmentShader='varying vec2 meadowXZ; uniform sampler2D edgeGrass;\n'+program.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     float bank=abs(meadowXZ.x)+.45*sin(meadowXZ.y*.48)+.25*cos(meadowXZ.y*1.6);
     float opening=7.8+2.8*smoothstep(4.,15.,meadowXZ.y);
     vec3 grass=texture2D(edgeGrass,meadowXZ*.16).rgb;
     float weight=smoothstep(opening-.5,opening+.7,bank+grass.g*.52);
     diffuseColor.rgb=mix(diffuseColor.rgb,grass*vec3(.69,.95,.87),weight);`);
  };
  m.customProgramCacheKey=()=> 'egg-meadow-bank-1';
  m.needsUpdate=true;
 });
}

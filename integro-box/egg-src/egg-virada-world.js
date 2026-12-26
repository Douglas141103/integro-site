import {panorama,tileFloor,surfaces,countryside,marquee} from './egg-art.js';
import * as T from 'three';
import {VIRADA,STARS} from './egg-virada.js';

const gold=0xffbc3b, mint=0x20f5dd, teal=0x058fae, blue=0x1350c4, ink=0x0c204d;
const tau=Math.PI*2;
function sparkleGeometry(){
 const s=new T.Shape();
 for(let i=0;i<10;i++){
   const a=i*Math.PI/5,r=i%2?.47:1;
   s[i?'lineTo':'moveTo'](r*Math.sin(a),r*Math.cos(a));
 }
 s.closePath();return new T.ExtrudeGeometry(s,{depth:.11,bevelSize:.055,bevelThickness:.05,bevelSegments:1});
}
export function peacock(g,limbs,{group,ball,cyl,torus,rod}){
 const fan=group(g,0,.5,.38);fan.scale.set(.74,.78,.78);limbs.push(fan);
 for(let i=-5;i<=5;i++){
   const f=group(fan);f.rotation.z=i*.276;
   const h=1.73-.013*i*i;
   ball(f,.27,i%2?blue:teal,0,h*.57,.04,1,h*2.1,.28);
   ball(f,.244,i%2?0x16c3b8:0x21bc86,0,h*.85,0,.96,1.61,.34);
   ball(f,.176,gold,0,h*.94,-.066,1,1.3,.27);
   ball(f,.135,0x062378,0,h*.94,-.092,1,1.26,.25);
   ball(f,.085,mint,0,h*.92,-.117,1,1.18,.32);
   rod(fan,[0,0,-.1],[-Math.sin(i*.276)*h*.73,Math.cos(i*.276)*h*.73,-.1],.012,gold);
 }
 ball(g,.4,0x164dd9,0,.62,.02,1,1.12,1.1);
 ball(g,.235,0x0f67dc,0,1,-.13,1,1.65,1);
 ball(g,.328,blue,0,1.34,-.19,1.06,1.04,.94);
 for(const sign of [-1,1]){
   const wing=group(g,sign*.36,.79,.035);limbs.push(wing);
   for(let j=0;j<3;j++)ball(wing,.19,[teal,0x26c9cc,gold][j],sign*(.055+j*.09),-.1+j*.045,.05,.53,1.62,.84).rotation.z=sign*(.48+j*.29);
   ball(g,.114,0xffffd6,sign*.128,1.35,-.458,1.09,.92,.34);
 }
 for(let i=-1;i<=1;i++){
   rod(g,[0,1.59,-.16],[i*.15,1.87-Math.abs(i)*.05,-.11],.018,teal);
   ball(g,.06,gold,i*.15,1.87-Math.abs(i)*.05,-.11);
 }
 cyl(g,.006,.128,.26,0xff9c19,0,1.24,-.54,6).rotation.x=-Math.PI/2;
 torus(g,.245,.043,gold,0,.97,-.13).rotation.x=1.43;
 cyl(g,0,.133,.22,gold,0,.82,-.39,4).rotation.z=Math.PI;
 ball(g,.076,mint,0,.85,-.439);
 return {faceY:1.365,faceZ:-.496};
}
export function eventShell(g,rarity,{mesh,geo,torus,ball,group,shellGeometry}){
 g.name='Ovo da Virada';
 mesh(g,geo('egg-shell',shellGeometry),0x026181,0,.5,0);
 for(const sign of [-1,1]){
   const band=torus(g,.395,.033,gold,0,.5+sign*.19,0);
   band.rotation.set(Math.PI/2,sign*.28,.2);band.scale.set(.99,1.02,1);
   for(const side of [-1,1])ball(g,.048,mint,side*.29,.51+sign*.11,.305*sign);
 }
 const medal=mesh(g,geo('star27',sparkleGeometry),gold,0,.54,.406,true);
 medal.scale.setScalar(.173);
 ball(g,.059,mint,0,.548,.45,1,1,.55);
 torus(g,.224,.019,gold,0,.54,.375);
 ball(g,.058,0xffe694,0,1.063,0);
 torus(g,.4,.024,rarity,0,.04,0).rotation.x=Math.PI/2;
 return g;
}

// Instance only fixed scenery, never a bone, a player, a moving obstacle or a collectible.
export function batchProps(root,items){
 const buckets=new Map();
 root.updateWorldMatrix(true,true);
 const inv=root.matrixWorld.clone().invert();
 for(const m of items){
   if(!m.isMesh||!m.parent||m.material.map||m.material.transparent)continue;
   const key=m.geometry.uuid+':'+m.material.uuid;
   if(!buckets.has(key))buckets.set(key,[]);
   buckets.get(key).push(m);
 }
 for(const group of buckets.values()){
   if(group.length<3)continue;
   const first=group[0],batch=new T.InstancedMesh(first.geometry,first.material,group.length);
   batch.name='Cenário fixo';batch.receiveShadow=first.receiveShadow;
   group.forEach((o,i)=>{batch.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));o.removeFromParent();});
   batch.computeBoundingSphere();root.add(batch);
 }
}
function fireworkField(parent){
 const disk=document.createElement('canvas');disk.width=disk.height=32;
 const ctx=disk.getContext('2d'),a=ctx.createRadialGradient(16,16,0,16,16,16);
 if(a?.addColorStop){a.addColorStop(0,'white');a.addColorStop(.32,'#ffffffe0');a.addColorStop(1,'#ffffff00');ctx.fillStyle=a;ctx.fillRect(0,0,32,32);}
 const halo=new T.CanvasTexture(disk);
 const sets=[];
 for(let i=0;i<6;i++){
   const n=112,pos=new Float32Array(n*3),colors=new Float32Array(n*3);
   const geom=new T.BufferGeometry(),color=new T.Color([gold,mint,0xff819b,0xbb93ff][i%4]);
   for(let k=0;k<n;k++){
     const a=k*2.39996,rr=Math.sqrt(1-(2*k/n-1)**2);
     pos.set([Math.cos(a)*rr,Math.sin(a)*rr,2*k/n-1],3*k);
     (k%4?color:new T.Color(0xfff3d0)).toArray(colors,3*k);
   }
   geom.setAttribute('position',new T.BufferAttribute(pos,3));
   geom.setAttribute('color',new T.BufferAttribute(colors,3));
   const dots=new T.Points(geom,new T.PointsMaterial({map:halo,vertexColors:true,size:.43,transparent:true,depthWrite:false,toneMapped:false,fog:false,blending:T.AdditiveBlending}));
   parent.add(dots);sets.push(dots);
 }
 return (p,t,quiet)=>{
   for(let i=0;i<sets.length;i++){
     const m=sets[i],u=quiet?.35:(t*.32+i*.367)%1;
     m.visible=u<.93;if(!m.visible)continue;
     m.position.set((i%2?-1:1)*(4+i*1.48),7.8+i%3*1.8-3*u*u,p.z+(i>=4?1:-1)*(28+i%4*6));
     m.scale.setScalar(.1+(3+i*.5)*(1-(1-u)**3));m.material.opacity=Math.min(.94,Math.max(0,1.6-1.75*u));
   }
 };
}
function eveningSky(root){
 const sphere=new T.Mesh(new T.SphereGeometry(111,32,18),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,
   uniforms:{horizon:{value:new T.Color()},zenith:{value:new T.Color()}},
   vertexShader:'varying vec3 v;void main(){ v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
   fragmentShader:`varying vec3 v;uniform vec3 horizon;uniform vec3 zenith;
   void main(){float h=smoothstep(-0.075,0.38,normalize(v).y);gl_FragColor=vec4(mix(horizon,zenith,h),1.);
   #include <colorspace_fragment>
   }`
 }));
 sphere.renderOrder=-110;root.add(sphere);
 return (camera,color,night,show)=>{
   sphere.visible=show;if(!show)return;
   sphere.position.copy(camera.position);
   const u=sphere.material.uniforms;
   u.horizon.value.copy(color);u.zenith.value.copy(color).multiplyScalar(.43);
   if(night)u.zenith.value.setHex(0x060f30);
 };
}
export function createVirada({root,base,zones,animated,helpers,guardians,nests}){
 const {box,cyl,ball,mesh,geo,torus,label,group,rod}=helpers;
 const stage=zones[VIRADA.world], avenue=group(stage),street=group(avenue),entrance=group(zones[0],VIRADA.gate.x,0,VIRADA.gate.z);
 const sky=eveningSky(root),paint=panorama(root),sparks=group(root),fireworks=fireworkField(sparks);
 const star=(p,x,y,z,r,c=gold)=>{const s=mesh(p,geo('star27',sparkleGeometry),c,x,y,z,true);s.scale.setScalar(r);return s;};
 function festivalGate(parent,width,title){
   const h=width>5?5.7:3.35;
   for(const sign of [-1,1]){
     const x=sign*width/2;
     cyl(parent,.13,.22,h,ink,x,h/2,0,10);
     for(const y of [.22,h-.19,h])cyl(parent,.26,.26,.16,gold,x,y,0,10);
     ball(parent,.25,0xffdf78,x,h+.37,0,1,1.35,1);
     cyl(parent,.05,.05,h-.58,teal,x,h*.5,.2,8);
   }
   box(parent,width+.76,.42,.48,ink,0,h,0);
   for(const a of [-.23,.23])box(parent,width+.8,.07,.52,gold,0,h+a,0);
   label(parent,title,0,h+.7,0,width>5?5.7:4.32,'#ffe18b','#053259');
 }
 const simple=group(entrance);
 festivalGate(simple,3.85,'FELIZ 2027');
 torus(simple,1.42,.1,gold,0,1.54,0);
 torus(simple,1.29,.056,mint,0,1.54,0);
 const emblem=star(simple,0,1.58,0,.8);
 for(let i=0;i<14;i++)ball(simple,.07,0xfff7c4,1.42*Math.cos(tau*i/14),1.54+1.42*Math.sin(tau*i/14),.088);
 const totem=marquee(entrance,5.41,5.95,helpers);
 const portal=group(entrance);portal.scale.setScalar(.75);
 torus(portal,1.36,.06,mint,0,1.52,0);
 torus(portal,1.44,.065,gold,0,1.52,0);
 const glass=new T.Mesh(new T.CircleGeometry(1.34,48),new T.MeshBasicMaterial({color:0x032958,side:T.DoubleSide,transparent:true,opacity:.78,depthWrite:false}));glass.position.set(0,1.52,-.05);portal.add(glass);
 const badge=star(portal,0,1.54,0,.79);
 for(let j=0;j<12;j++)ball(portal,.055,0xffefab,1.386*Math.cos(tau*j/12),1.52+1.386*Math.sin(tau*j/12),.07);
 const ret=group(avenue,0,0,VIRADA.exit.z);festivalGate(ret,12.5,'SAÍDA  •  CURRAL');
 const last=group(avenue,0,0,VIRADA.nest.z-10);const fallback=group(last);festivalGate(fallback,12.5,'FELIZ 2027');const crown=marquee(last,11.7,9.2,helpers);
 const center=-1964;
 box(street,90,.5,150,0x0e2856,0,-.49,center);
 const avenueFloor=box(street,12.7,.36,116,0x204977,0,-.185,center);
 tileFloor(avenueFloor,2,7.5,true);
 
 for(const side of [-1,1]){
   for(const [x,w,c] of [[6,.21,gold],[5.72,.05,mint],[4.45,.08,teal]])box(street,w,.03,116,c,x*side,.013,center);
   box(street,.24,.36,116,ink,6.34*side,.16,center);
   box(street,.24,.06,116,teal,6.34*side,.38,center);
   for(let j=0;j<17;j++){
     const z=-1910-j*6.6,x=6.6*side;
     cyl(street,.095,.165,3.64,ink,x,1.82,z,8);
     cyl(street,.32,.34,.38,gold,x,.24,z,8);
     cyl(street,.37,.37,.86,0xffcb50,x,3.95,z,8);
     cyl(street,0,.54,.36,0x0a6375,x,4.56,z,8);
     cyl(street,.055,.088,.29,gold,x,4.81,z,8);
     for(const sideZ of [-1,1])cyl(street,.034,.034,.87,ink,x-side*.24,3.95,z+.29*sideZ,6);
     for(const a of [-1,1])cyl(street,.42,.5,.15,gold,x,3.95+a*.45,z,8);
     ball(street,.29,0xffeb95,x-side*.281,3.95,z,.71,1.14,1);
     const h=3+(j*7%11),bx=side*(12+Math.cos(j*13)*1.8);
     const b=box(street,5,1,5,j%2?0x182558:0x212e73,bx,h*.5,z);b.scale.y=h;
     for(let k=0;k<h-1;k+=2)for(const o of [-1.3,0,1.3]){
       if((j+k+o*10)%4===0)continue;
       box(street,.07,.74,.64,(j+k)%3?0xffc276:0x5de2ed,bx-side*2.51,k+1.4,z+o);
       box(street,.64,.74,.07,(j+k)%3?0xffc276:0x5de2ed,bx+o,k+1.4,z+2.51);
     }
     if(side>0&&j%3===0&&j<10){
       for(let k=-7;k<=7;k++)if(Math.abs(k)>=4)ball(street,.096,k%2?0xffdb6e:mint,k*.89,5.55+.019*k*k,z);
     }
   }
 }
 for(let j=0;j<8;j++){
   const z=-1922-j*11;
   for(const side of [-1,1])box(street,.92,.02,.12,0x5a9dae,side*.4,.029,z).rotation.y=-side*.42;
 }
 const collectibles=STARS.map(({x,z})=>{
   const set=group(stage,x,0,z),coin=star(set,0,1.3,0,.74);
   const ring=torus(set,.94,.038,0xffde66,0,1.3,0);
   const foot=torus(set,1.18,.044,mint,0,.08,0);foot.rotation.x=Math.PI/2;
   return {set,coin,ring};
 });
 const nest=nests[VIRADA.world],guard=guardians[VIRADA.world];
 nest.plaque.sprite.visible=false;
 const shield=new T.Mesh(new T.SphereGeometry(1.95,24,12,0,tau,0,Math.PI/2),new T.MeshBasicMaterial({color:mint,opacity:.38,transparent:true,depthWrite:false}));
 nest.g.add(shield);
 const light=torus(nest.g,1.97,.064,mint,0,.095,0);light.rotation.x=Math.PI/2;
 const floorShadow=new T.Mesh(new T.CircleGeometry(.58,24),new T.MeshBasicMaterial({color:0x07162e,transparent:true,opacity:.29,depthWrite:false}));
 floorShadow.rotation.x=-Math.PI/2;root.add(floorShadow);
 // Festoon lights at the start line; fixed meshes are batched once per zone.
 for(const side of [-1,1])for(let j=0;j<6;j++){
   const x=side*8,z=-5-j*7;
   cyl(zones[0],.07,.1,3.3,0x115064,x,1.65,z,8);
   ball(zones[0],.29,j%2?gold:teal,x,3.38,z,1,1.3,1);
   if(!j)continue;
   for(let k=1;k<6;k++)ball(zones[0],.087,k%2?gold:mint,x,3.3-Math.sin(k*Math.PI/6)*.6,z+k*7/6);
 }
 // Fixed lights are rendered together in one pass, including their halos.
 const lens=document.createElement('canvas');lens.width=lens.height=64;
 const ctx=lens.getContext('2d'),fade=ctx.createRadialGradient(32,32,0,32,32,32);
 if(fade?.addColorStop){
   fade.addColorStop(0,'#fff');fade.addColorStop(.18,'rgba(255,222,131,.85)');
   fade.addColorStop(.45,'rgba(255,180,74,.28)');fade.addColorStop(1,'rgba(255,144,35,0)');
   ctx.fillStyle=fade;ctx.fillRect(0,0,64,64);
 }
 const glowMap=new T.CanvasTexture(lens);
 function glows(parent,xyz,size){
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   parent.add(new T.Points(geo,new T.PointsMaterial({map:glowMap,size,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})));
 }
 const lamps=[],bulbs=[];
 for(let j=0;j<17;j++)for(const side of [-1,1]){
   lamps.push(6.12*side,3.94,-1910-j*6.6);
   if(j<6)bulbs.push(7.78*side,3.38,-5-j*7);
 }
 glows(street,lamps,3.7);glows(zones[0],bulbs,2.4);
 // Continuous perspective guides through the first track, with a clear starting line.
 const launch=group(zones[0]);
 // The right side leads straight into Campos do Sol.
 const sign=group(launch,3.74,0,-5.4);
 for(const side of [-1,1]){cyl(sign,.075,.075,1.75,0x805535,side*1.28,.87,0,8);ball(sign,.13,gold,side*1.28,1.84,0);}
 label(sign,'CAMPOS DO SOL',0,1.53,0,3.64,'#fff8c0','#07565e');
 for(const x of [-.94,0,.94])for(const side of [-1,1])box(sign,.105,.45,.105,0x0f7262,x+side*.108,2.38,0).rotation.z=side*.55;
 
 for(const side of [-1,1]){
   for(const [x,w,c] of [[6.8,.14,0xffc352],[6.58,.042,0xffefb4],[2.65,.07,0xffedc5]])box(launch,w,.012,10.6,c,x*side,.017,3.3);
   for(let j=0;j<3;j++)box(launch,1.02,.022,.19,0xfff6da,side*.44,.027,1.4-j*1.45).rotation.y=-side*.42;
 }
 for(let i=-9;i<9;i++)for(let j=0;j<2;j++)box(launch,.62,.022,.32,(i+j)%2?0x275978:0xfff4d5,(i+.5)*.62,.036,4.24+j*.32);
 batchProps(launch,launch.children.slice());
 // A small repeating surface texture keeps the lanes legible even far from the start.
 const tile=document.createElement('canvas');tile.width=tile.height=256;
 const brush=tile.getContext('2d');brush.fillStyle='#fff';brush.fillRect(0,0,256,256);
 for(let row=0;row<8;row++)for(let col=-1;col<4;col++){
   const x=col*64+row%2*32,y=row*32,v=241+((col+17)*7+row*3)%14;
   brush.fillStyle='rgb('+v+','+v+','+v+')';brush.fillRect(x,y,64,32);
   brush.fillStyle='#dedfe6';brush.fillRect(x,y,64,1.5);brush.fillRect(x,y,1.4,32);
 }
 const tex=new T.CanvasTexture(tile);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;
 const maps=new Map();
 function pave(m){
   const width=m.geometry.parameters.width,depth=m.geometry.parameters.depth;
   const key=width+':'+depth;
   if(!maps.has(key)){const t=tex.clone();t.repeat.set(width/8,depth/8);t.anisotropy=2;t.needsUpdate=true;maps.set(key,t);}
   m.material.map=maps.get(key);
 }
 for(const z of zones.slice(0,23))z.traverse(o=>{if(o.name==='TrackSurface')pave(o);});
 base.children.filter(o=>o.isMesh&&o.geometry.parameters.width===28.5&&o.geometry.parameters.depth===30).forEach(pave);
 surfaces(base,zones);countryside(base,zones);
 const fixed=[];street.traverse(m=>{if(m.isMesh&&m!==avenueFloor)fixed.push(m);});batchProps(street,fixed);
 const moving=new Set(animated.map(a=>a.mesh));
 for(const z of [base,...zones.slice(0,23)]){
   batchProps(z,z.children.filter(m=>m.isMesh&&!moving.has(m)&&!m.name&&!m.material.emissive?.getHex()&&m.geometry.type!=='LatheGeometry'));
 }
 return {update(game,camera,scene,reduced){
   const p=game.player,inside=game.inVirada(),t=reduced?0:game.time;
   entrance.visible=!game.raceMode && !inside && p.z>-45 && p.z<42;
   emblem.rotation.y=Math.sin(t*1.9)*.63;emblem.position.y=1.59+.12*Math.sin(t*2.5);
   simple.visible=!totem.visible;fallback.visible=!crown.visible;portal.visible=totem.visible;
   badge.rotation.y=.45*Math.sin(t*1.6);badge.position.y=1.52+.10*Math.sin(t*2);
   paint(camera,scene.background,game.zone(),reduced);sky(camera,scene.background,inside,!paint.ready());
   floorShadow.visible=p.y<2.4&&!game.falling&&!game.jetFlight&&!game.inEgypt()&&!game.inHeaven()&&game.mode!=='train';
   floorShadow.position.set(p.x,.055,p.z);floorShadow.scale.setScalar(1-Math.min(.52,Math.max(0,p.y)*.21));
   sparks.visible=inside||(p.z>-24&&p.z<22&&!game.raceMode);
   if(sparks.visible)fireworks(p,t,reduced);
   if(!inside)return;
   last.scale.setScalar(camera.aspect>1.05?.92:1);
   ret.visible=camera.position.z<VIRADA.exit.z-1.8;
   for(const [i,c] of collectibles.entries()){
     c.set.visible=!(game.starMask&(1<<i));
     c.coin.rotation.y=.57*Math.sin(2.4*t+i);
     c.coin.position.y=c.ring.position.y=1.3+.11*Math.sin(t*2.8+i);
     c.ring.rotation.z=t;
   }
   if(game.guardians[VIRADA.world].state==='idle')guard.g.rotation.y=Math.PI+.13*Math.sin(t*1.7);
   shield.visible=game.viradaStars<7;
 }};
}

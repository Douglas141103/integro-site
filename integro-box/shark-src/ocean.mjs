import {water,garden} from './water.mjs';
import * as T from 'three';
import {REGIONS,WORLD} from './rules.mjs';
const rand=(seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;})(918273);
export function makeOcean(scene){
 const objects=[],geometries=new Set(),materials=new Set(),animated=[],landmarks=[];
 const mat=(color,emissive=0)=>{const m=new T.MeshPhongMaterial({color,emissive,emissiveIntensity:.7,shininess:16,specular:0x284055});materials.add(m);return m;};
 const sphere=new T.IcosahedronGeometry(1,1),cube=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(1,1,1,8),cone=new T.ConeGeometry(1,1,7);[sphere,cube,cylinder,cone].forEach(g=>geometries.add(g));
 const palette={rock:mat(0x154769),pink:mat(0xff426f),orange:mat(0xff774a),purple:mat(0x9950e8),kelp:mat(0x078263),kelp2:mat(0x51cb58),wood:mat(0x673348),wood2:mat(0xb27255),stone:mat(0xa2bfe0),gold:mat(0xfbd784),lava:mat(0xff9472,0xff683b),black:mat(0x252c55),ice:mat(0x86eaff)};
 const matrix=new T.Object3D();
 function batch(geo,material,items){const mesh=new T.InstancedMesh(geo,material,items.length);items.forEach((p,i)=>{matrix.position.set(p.x,p.y,p.z);matrix.rotation.set(p.rx||0,p.ry||0,p.rz||0);matrix.scale.set(p.sx||1,p.sy||1,p.sz||1);matrix.updateMatrix();mesh.setMatrixAt(i,matrix.matrix);});mesh.computeBoundingSphere();scene.add(mesh);objects.push(mesh);return mesh;}
 function part(group,geo,material,x,y,z,sx,sy,sz,rz=0,ry=0){const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.set(0,ry,rz);group.add(m);return m;}
 const terrain=new T.PlaneGeometry(WORLD.width,WORLD.depth,120,80);terrain.rotateX(-Math.PI/2);const attr=terrain.attributes.position,colors=[];
 for(let i=0;i<attr.count;i++){const x=attr.getX(i),z=attr.getZ(i),y=Math.sin(x*.025)*Math.cos(z*.019)*2+Math.sin(x*.06+z*.03);attr.setY(i,y-3);const ri=(z<0?0:3)+Math.max(0,Math.min(2,Math.floor((x+900)/600))),c=new T.Color(REGIONS[ri].floor);c.multiplyScalar(.85+rand()*.24);colors.push(c.r,c.g,c.b);}
 terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));terrain.computeVertexNormals();geometries.add(terrain);const floorMat=new T.MeshLambertMaterial({vertexColors:true});materials.add(floorMat);const floor=new T.Mesh(terrain,floorMat);scene.add(floor);objects.push(floor);
 for(const [ri,r] of REGIONS.entries()){
  const rocks=[],corals=[],branches=[],leaves=[],pillars=[],tops=[];
  for(let i=0;i<95;i++){const x=r.x+(rand()-.5)*565,z=r.z+(rand()-.5)*565,s=2+rand()*(ri===0?5:9);if(Math.hypot(x-r.x,z-r.z)<30)continue;rocks.push({x,y:s*.3-1,z,sx:s,sy:s*.7,sz:s,ry:rand()*6});
   for(let j=0;j<3;j++){const bx=x+(rand()-.5)*s*2,bz=z+(rand()-.5)*s*2,h=3+rand()*8;
    if(r.kind==='kelp'){branches.push({x:bx,y:h,z:bz,sx:.6,sy:h*2,sz:.6,rz:(rand()-.5)*.3});for(let k=1;k<4;k++)leaves.push({x:bx+Math.sin(k)*2,y:k*h*.5,z:bz,sx:2.8,sy:1.1,sz:.8,rz:k*.7});}
    else if(r.kind==='ice')pillars.push({x:bx,y:h,z:bz,sx:2+rand()*3,sy:h*2,sz:2+rand()*3,rz:(rand()-.5)*.3});
    else if(r.kind==='volcano'){pillars.push({x:bx,y:h*.4,z:bz,sx:3,sy:h,sz:3});tops.push({x:bx,y:h*.9,z:bz,sx:1.8,sy:.5,sz:1.8});}
    else{branches.push({x:bx,y:h*.4,z:bz,sx:.75,sy:h,sz:.75,rz:(rand()-.5)*.8});corals.push({x:bx,y:h*.8,z:bz,sx:1.4+rand()*2,sy:1.5,sz:1.5});}
   }
  }
  batch(sphere,r.kind==='volcano'?palette.black:palette.rock,rocks);
  if(corals.length){batch(sphere,ri===0?palette.pink:palette.purple,corals);batch(cylinder,palette.orange,branches);}
  if(leaves.length){batch(cylinder,palette.kelp,branches);animated.push(batch(sphere,palette.kelp2,leaves));}
  if(pillars.length)batch(r.kind==='ice'?cone:cylinder,r.kind==='ice'?palette.ice:palette.black,pillars);
  if(tops.length)batch(sphere,palette.lava,tops);
  const g=new T.Group();g.name=r.kind;g.position.set(r.x+(ri?44:25),0,r.z-(ri?64:35));landmarks.push(g);scene.add(g);objects.push(g);
  if(r.kind==='coral'){
   for(let i=0;i<11;i++){const a=i/10*Math.PI;part(g,sphere,palette.rock,Math.cos(a)*20,Math.sin(a)*25+4,0,4.3,5,4);}
   for(let i=0;i<10;i++)part(g,sphere,palette.purple,(rand()-.5)*50,2,(rand()-.5)*30,4,2,4);
  }else if(r.kind==='kelp'){
   for(let i=0;i<16;i++){const a=i/16*Math.PI*2;part(g,cylinder,palette.kelp,Math.cos(a)*25,26,Math.sin(a)*25,1.5,52,1.5,Math.sin(a)*.15);for(let j=0;j<4;j++)part(g,sphere,palette.kelp2,Math.cos(a)*25+Math.sin(j)*5,12+j*11,Math.sin(a)*25,8,2,3,j*.5);}
  }else if(r.kind==='wreck'){
   g.rotation.z=.15;
   for(let j=0;j<12;j++){
    part(g,cylinder,palette.wood,-31+j*5.7,15,10,.38,6,.38);
    if(j<4)part(g,cube,palette.gold,-29+j*3.5,20,10.1,2,4,.25);
   }
   part(g,cube,palette.wood,0,18,10,64,.65,.7);
   part(g,sphere,palette.wood,0,6,0,43,10,15);part(g,cube,palette.wood2,0,12,0,65,2,24);part(g,cube,palette.wood,-24,19,0,16,14,20);
   for(const x of [-10,16]){part(g,cylinder,palette.wood2,x,33,0,1,45,1);part(g,cube,palette.wood2,x,43,0,1,1,28);part(g,cube,palette.stone,x,34,0,.5,17,24,.08);}
   for(let k=0;k<7;k++)for(const side of [-1,1])part(g,sphere,palette.black,-17+k*7,8,side*13,2,2,1);
   part(g,cube,palette.gold,35,3,12,6,5,5);
  }else if(r.kind==='ruins'){
   part(g,cube,palette.stone,0,2,0,80,4,65);
   for(const x of [-27,0,27])for(const z of [-22,22]){part(g,cylinder,palette.stone,x,18,z,3,30,3);part(g,cube,palette.gold,x,33,z,8,3,8);}
   part(g,cube,palette.stone,0,36,0,76,4,60);part(g,cone,palette.purple,0,44,0,40,15,30);part(g,sphere,palette.gold,0,16,0,8,8,8);
  }else if(r.kind==='volcano'){
   part(g,cone,palette.black,0,16,0,48,40,48);
   const ember=new T.MeshBasicMaterial({color:0xff5d18,fog:false});materials.add(ember);
   for(let k=0;k<8;k++){
    const a=k*.7854;
    const seam=part(g,cylinder,ember,Math.cos(a)*22,18,Math.sin(a)*22,.72,43,.72,0,-a);
    seam.rotation.order='YXZ';seam.rotation.z=.87;
   }part(g,cylinder,ember,0,33,0,12,2,12);
   for(let i=0;i<9;i++){const a=i/9*Math.PI*2;part(g,sphere,ember,Math.cos(a)*36,7,Math.sin(a)*36,4,3,4);}
  }else{
   for(let i=0;i<9;i++){const a=i/9*Math.PI*2;part(g,cone,palette.ice,Math.cos(a)*30,30,Math.sin(a)*30,8,42+rand()*43,8,Math.sin(a)*.33);}
   part(g,sphere,palette.purple,0,10,0,14,14,14);
  }
 }
 garden(scene,batch,sphere,geometries,materials,rand);
 const light=water(scene,floorMat,objects,materials,geometries);
 return {landmarks,update(t,position){light(t,position);animated.forEach(m=>m.rotation.z=.003*Math.sin(t*.65));landmarks.forEach(g=>{g.visible=Math.hypot(g.position.x-position.x,g.position.z-position.z)<500;});},dispose(){objects.forEach(o=>{scene.remove(o);if(o.isInstancedMesh)o.dispose();});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());}};
}

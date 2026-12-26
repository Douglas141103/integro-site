import * as T from 'three';
import {VIRADA} from './egg-virada.js';
import {EGYPT} from './egg-egypt.js';
import {TRACK_HALF_WIDTH,TRACK_GROUND_WIDTH} from './egg-track.js';

const tau=Math.PI*2, gold=0xffc34b, ivory=0xfff2cc, ink=0x183458, mint=0x65f6ec;
const {sin,cos,PI}=Math;

// A shared texture per illustration, fetched only when the track approaches.
// Keep the solid-colour model until decoding succeeds, even on a slow connection.
export function createTrackSides(zones,worlds,{group,mesh,geo,box,cyl,ball,torus,rod}){
 const maps=new Map(),built=new Map();
 function paint(m,id,light=0,repeat=1){
  if(typeof document==='undefined')return m;
  const key=id+':'+repeat;
  if(!maps.has(key)){
   const img=document.createElement('img');
   maps.set(key,new Promise(done=>{
    img.onload=()=>{
     const map=new T.Texture(img);map.colorSpace=T.SRGBColorSpace;
     if(repeat!==1){map.wrapS=T.RepeatWrapping;map.repeat.x=repeat;}
     map.anisotropy=2;map.needsUpdate=true;done(map);
    };
    img.onerror=()=>done(null);
    img.src='./assets/egg-sides27/decor'+id+'.webp';
   }));
  }
  const mat=m.material=m.material.clone();
  maps.get(key).then(map=>{
   if(!map)return;
   mat.map=map;mat.color.setHex(0xffffff);
   if(mat.emissive&&light){mat.emissive.set(0xffffff);mat.emissiveMap=map;mat.emissiveIntensity=light;}
   if(id===15)mat.vertexColors=false;
   mat.needsUpdate=true;
  });
  return m;
 }
 const disc=(p,r,y,z,c)=>mesh(p,geo('dial'+r,()=>new T.CircleGeometry(r,40)),c,0,y,z);
 const crystal=(p,r,h,x,y,z,c)=>{const m=mesh(p,geo('side-jewel',()=>new T.OctahedronGeometry(1)),c,x,y,z);m.scale.set(r,h,r);return m;};
 function halo(p,r,y,c=gold){
  const band=torus(p,r,.055,c,0,y,0);band.rotation.x=PI/2;return band;
 }
 // Repeated fragments share a draw call. Motion is analytical, independent of FPS.
 function swarm(parent,count,color,place){
  const inst=new T.InstancedMesh(geo('side-motes',()=>new T.IcosahedronGeometry(1)),new T.MeshBasicMaterial({color}),count);
  parent.add(inst);inst.instanceMatrix.setUsage(T.DynamicDrawUsage);inst.frustumCulled=false;
  const o=new T.Object3D();
  return t=>{
   for(let k=0;k<count;k++){place(o,(t+k*.618034)%1,k*2.4,k);o.updateMatrix();inst.setMatrixAt(k,o.matrix);}
   inst.instanceMatrix.needsUpdate=true;
  };
 }
 function drift(p,color,fall=false){
  return swarm(p,21,color,(o,u,a,k)=>{
   o.position.set(1.5*sin(a+u*2),.25+(fall?1-u:u)*5.3,1.4*cos(a)+.36*sin(5*u+a));
   o.scale.setScalar((.036+k%3*.023)*sin(PI*u));
  });
 }
 function burst(p,color){
  return swarm(p,17,color,(o,u,a,k)=>{
   const d=u*(.65+k%4*.31);
   o.position.set(d*cos(a),4*u*(1-u)*(1.5+k%5*.45),d*sin(a));
   o.scale.setScalar(.128*(1-u*u));o.scale.y*=1.7;o.rotation.set(a+u*4,a,a*.4);
  });
 }
 function wings(p,id,span){
  const pivots=[];
  for(const s of [-1,1]){
   const arm=group(p,s*.08,0,0);pivots.push(arm);
   for(let k=0;k<3;k++){
    const f=ball(arm,span*(.58-k*.08),k?mint:ivory,s*span*(.57-k*.06),span*(.35-k*.26),0,1,.35,.13);
    f.rotation.z=s*(.56-k*.4);paint(f,id,.16);
   }
  }
  return t=>{pivots[0].rotation.y=.75*sin(t);pivots[1].rotation.y=-pivots[0].rotation.y;};
 }
 function mill(p){
  cyl(p,1.13,1.7,4.6,0xffdb99,0,2.3,0,12);
  for(const h of [.24,3.34,4.5])halo(p,1.7-h*.117,h,0xa0532f);
  cyl(p,.06,1.63,1.84,0xb13931,0,5.49,0,12);
  box(p,.9,1.56,.23,0x743624,0,.8,1.56);
  ball(p,.45,0x743624,0,1.56,1.51,1,1,.29);
  ball(p,.086,gold,.26,.91,1.72);
  for(const s of [-1,1])box(p,.34,.56,.16,ink,s*.78,2.63,1.14).rotation.y=.57*s;
  const hub=group(p,0,4.42,1.68);
  rod(p,[0,4.42,1],[0,4.42,1.65],.16,ink);
  for(let k=0;k<4;k++){
   const spoke=group(hub);spoke.rotation.z=k*PI/2;
   box(spoke,.13,3.37,.17,0x754228,0,1.68,0);
   box(spoke,.88,2.36,.11,0xb46232,.32,2.19,0);
   box(spoke,.74,2.16,.12,ivory,.32,2.19,0);
   for(const h of [1.83,2.54])box(spoke,.78,.055,.14,0xc98d54,.32,h,0);
  }
  ball(hub,.42,gold,0,0,.12,1,1,.64);
  return t=>hub.rotation.z=-.57*t-.09*sin(t*.64);
 }
 function clock(p,j){
  if(j===1){
   cyl(p,1.05,1.35,.39,ink,0,.2,0);
   const frame=group(p,0,2.22,0);frame.name="Hourglass";
   for(const s of [-1,1]){
    cyl(frame,1,1,.19,gold,0,s*1.74,0);
    cyl(frame,.08,.08,3.45,ink,s*.93,0,0);
    const glass=cyl(frame,.78,.08,1.65,mint,0,s*.825,0);
    glass.rotation.z=s<0?PI:0;glass.material=glass.material.clone();
    Object.assign(glass.material,{transparent:true,opacity:.26,depthWrite:false});
   }
   const up=cyl(frame,.63,.04,1,0xffb439,0,.5,0),down=cyl(frame,.03,.63,1,0xffb439,0,-1.15,0);
   const stream=cyl(frame,.04,.055,1.64,gold,0,-.82,0);
   return t=>{const v=t%8,d=Math.min(1,v/6.6),h=Math.cbrt(1-d),flip=Math.max(0,(v-6.6)/1.4);
    up.scale.set(h,h*1.32,h);up.position.y=h*.66;down.scale.y=1.32*d;down.position.y=-1.65+.66*d;
    stream.visible=v<6.6;frame.rotation.z=PI*flip*flip*(3-2*flip);
   };
  }
  cyl(p,.68,1.03,3.55,0x175974,0,1.77,0);
  for(const h of [.24,2.05])halo(p,1.03-h*.095,h);
  const dial=group(p,0,3.84,.76);
  cyl(dial,1.56,1.56,.55,ink).rotation.x=PI/2;torus(dial,1.52,.095,gold,0,0,.28);
  paint(disc(dial,1.5,0,.283,0x125c6c),13,.21);
  const minute=group(dial,0,0,.35),hour=group(dial,0,0,.44);
  box(minute,.08,1.21,.055,ivory,0,.48,0);box(hour,.13,.86,.06,gold,0,.33,0);
  ball(dial,.14,0xff9f3e,0,0,.54);
  return t=>{minute.rotation.z=-t*.86;hour.rotation.z=-t*.86/12-2;};
 }
 function vignette(i,p,j,side){
  const height=3.9+j*.34;
  if(i===0)return mill(p);
  if(i===1){
   paint(ball(p,2.05,0xffb464,0,.02,0,1,.62,1.1),1,0,2);
   const stem=group(p,0,1,0);
   cyl(stem,.32,.4,2.75,0x328661,0,1.375,0,9);ball(stem,.32,0x328661,0,2.75,0);
   for(const s of [-1,1]){
    rod(stem,[0,1.2,0],[s*.83,1.43+s*.24,0],.2,0x4da86a);
    cyl(stem,.18,.21,.89,0x4da86a,s*.83,1.83+s*.24,0);
    ball(stem,.18,0x4da86a,s*.83,2.28+s*.24,0);
   }
   const flower=group(stem,0,3,0);
   for(let k=0;k<7;k++){const a=k*tau/7;ball(flower,.33,0xff466d,.33*sin(a),.33*cos(a),0,.59,1,.55).rotation.z=-a;}
   ball(flower,.21,gold,0,0,.15);
   return t=>{flower.scale.setScalar(.75+.28*sin(t*1.4));stem.rotation.z=.057*sin(t*1.78);};
  }
  if(i===2){
   const insect=group(p),flap=wings(insect,2,.97),motes=drift(p,0xffef7b);
   ball(insect,.18,ink,0,0,0,1,2.5,1);
   for(const s of [-1,1])rod(insect,[0,.3,0],[s*.21,.63,0],.025,gold);
   return t=>{insect.position.set(1.07*sin(t),3.6+.59*sin(t*2),.67*cos(t));insect.rotation.z=.27*cos(t);flap(t*9);motes(t*.21);};
  }
  if(i===3||i===20){
   const snow=drift(p,0xd6ffff,true),core=group(p,0,height,0);
   for(const s of [-1,0,1])paint(crystal(p,.58,1.46-.32*Math.abs(s),s*.84,1.1,0,0x94dffa),i,.19,2).rotation.z=-s*.4;
   if(i===3){
    cyl(core,1.17,1.17,.21,0x5096dd).rotation.x=PI/2;
    for(const s of [-1,1])paint(disc(core,1.16,0,s*.109,mint),3,.29).rotation.y=s<0?PI:0;
    torus(core,1.16,.056,ivory);
   }else paint(crystal(core,.52,1,0,0,0,mint),20,.35);
   const flap=i===20?wings(core,20,1.58):null;
   return t=>{core.position.y=height+.31*sin(t*1.6);core.rotation.y=.57*sin(t);if(flap)flap(t*2.8);else core.rotation.z=t*.42;snow(t*.24);};
  }
  if(i===4){
   const shape=geo('slope27',()=>new T.LatheGeometry([[2.3,0],[1.66,.63],[1.15,1.47],[.74,3.12],[.49,3.16],[.42,2.84]].map(v=>new T.Vector2(...v)),22));
   paint(mesh(p,shape,0x483447),4,.19,3);
   const vent=group(p,0,3.12,0),spray=burst(vent,0xff9036);
   const molten=ball(vent,.57,0xffb52d,0,0,0,1,.26,1);halo(vent,.58,.02,0xff640e);
   return t=>{spray(t*.72);molten.scale.y=.41+.18*sin(t*6);};
  }
  if(i===5){
   const prism=paint(crystal(p,1.04,2,0,3.15,0,0xbb85ff),5,.21,2);
   const orbit=group(p,0,3,0);
   for(let k=0;k<5;k++){const a=k*tau/5;crystal(orbit,.23,.52,1.62*cos(a),0,1.62*sin(a),k%2?mint:0xffb0e3);}
   halo(orbit,1.62,0,0xa9ebff);
   return t=>{prism.position.y=3.23+.29*sin(t*1.6);prism.rotation.y=t*.58;orbit.rotation.set(.48*sin(t),-t,.57);};
  }
  if(i===6){
   const solar=group(p,0,height,0),planet=paint(ball(solar,1.43,0x9076dc),6,.17,2);
   const orbit=group(solar);orbit.rotation.z=-.4;
   halo(orbit,2.03,0);halo(orbit,2.21,0,0xffdda2);
   ball(orbit,.27,ivory,2.22,0,0);
   return t=>{solar.position.y=height+.5*sin(t);planet.rotation.y=t*.3;orbit.rotation.order='ZXY';orbit.rotation.y=t*.75;orbit.rotation.x=.28*cos(t*.6);};
  }
  if(i===7){
   const fish=group(p),tail=group(fish,-.79,0,0);
   paint(ball(fish,.7,0xffbb4c,0,0,0,1.38,.85,.58),7,.13,2);
   for(const s of [-1,1]){
    ball(tail,.46,0xff7855,-.28,.22*s,0,1,.61,.25).rotation.z=-s*.67;
    ball(fish,.156,ivory,.51,.1,s*.32);ball(fish,.088,ink,.54,.12,s*.436);
    ball(fish,.34,0xff8464,-.18,-.12,s*.38,1,.54,.32).rotation.z=.38;
   }
   fish.scale.setScalar(1.28);
   const bubbles=swarm(p,13,0xa0ffff,(o,u,a)=>{o.position.set(1.64*cos(a+u),4*u,sin(a));o.scale.setScalar(.115*sin(PI*u));});
   return t=>{const a=t*1.39;fish.position.set(1.42*sin(a),2.45+.94*cos(a),.74*cos(a));fish.rotation.y=Math.atan2(.74*sin(a),1.42*cos(a));fish.rotation.z=-.49*sin(a);tail.rotation.y=.65*sin(10*t);bubbles(.35*t);};
  }
  if(i===8){
   cyl(p,.14,.16,3.6,ivory,0,1.8,0);const head=group(p,0,3.55,0);
   cyl(head,1.34,1.34,.43,0xff76a9).rotation.x=PI/2;torus(head,1.29,.23,0xff6994);
   for(const s of [-1,1]){
    paint(disc(head,1.32,0,s*.239,ivory),8,.14).rotation.y=s<0?PI:0;
    ball(p,.48,mint,s*.39,1.84,.1,1,.62,.4).rotation.z=s*.35;
   }
   ball(p,.22,gold,0,1.84,.23);
   return t=>head.rotation.z=t*.72*side;
  }
  if(i===9){
   const stalks=group(p);
   for(const s of [-1,0,1]){
    const h=5.4-.92*s*s;
    paint(cyl(stalks,.22,.32,h,0x54a861,s*.83,h/2,0),9,0);
    for(let n=0;n<3;n++)ball(stalks,.62,0x56ba58,s*.83+(n%2?-.55:.55),h-.32-n*.81,0,1,.24,.48).rotation.z=n%2?-.48:.48;
   }
   const pivot=group(stalks,0,4.8,.29);rod(pivot,[0,0,0],[0,-.89,.53],.042,gold);
   ball(pivot,.68,0xff5641,0,-1.48,.54,1,1.17,1);
   for(const h of [-.83,-2.13])cyl(pivot,.41,.41,.14,gold,0,h,.54);
   return t=>{stalks.rotation.z=.058*sin(1.65*t);pivot.rotation.z=.26*sin(t*1.65-.8);};
  }
  if(i===10){
   const makeGear=(x,y,n)=>{
    const wheel=group(p,x,y,1.06),r=n*.098;
    cyl(wheel,r,r,.28,ink).rotation.x=PI/2;
    paint(disc(wheel,r,0,.153,gold),10,.09);
    torus(wheel,r,.065,gold,0,0,.13);
    for(let k=0;k<n;k++){const a=k*tau/n;box(wheel,.27,.3,.29,0xc98739,(r+.095)*sin(a),(r+.095)*cos(a),0).rotation.z=-a;}
    cyl(wheel,.26,.26,.54,gold).rotation.x=PI/2;ball(wheel,.15,ink,0,0,.26);
    return wheel;
   };
   box(p,2.9,4.1,1.6,0x23465b,0,2.05,0);box(p,3.16,.18,1.79,gold,0,4.15,0);
   const a=makeGear(-.31,3.75,14),b=makeGear(-.31,1.4,8);
   return t=>{a.rotation.z=t*.56;b.rotation.z=PI/8-a.rotation.z*14/8;};
  }
  if(i===11){
   paint(cyl(p,.56,.75,3.65,ivory,0,1.825,0),11,.09,3);
   for(const h of [.25,3.6])cyl(p,.87,.91,.28,gold,0,h,0);
   const star=group(p,0,5,0),flap=wings(star,11,1.04);
   crystal(star,.54,.84,0,0,0,gold);halo(star,.6,.93);
   return t=>{star.position.y=5+.24*sin(t*2);flap(t*3);};
  }
  if(i===12){
   paint(cyl(p,.68,.88,3.4,0x554ba1,0,1.7,0),12,.3,2);
   halo(p,.77,3.4,mint);const cloud=group(p,0,5.7,0);
   for(const s of [-1,0,1])ball(cloud,1.12,s?0x5361ab:0x8694cc,s*.96,s?0:.32,0,1,.65,1);
   const bolt=group(cloud,0,-.38,.28);
   const path=[[.29,0,0],[-.38,-.81,0],[.29,-.74,0],[-.2,-1.82,0]];
   for(let k=0;k<3;k++)rod(bolt,path[k],path[k+1],.103,0xafffff);
   const charge=paint(ball(p,.49,mint,0,3.76,0),12,.8);
   return t=>{charge.rotation.y=t;cloud.position.x=.29*sin(t);bolt.scale.x=.81+.21*sin(t*5);cloud.position.y=5.7+.15*cos(1.7*t);};
  }
  if(i===13)return clock(p,j);
  if(i===14){
   const mushroom=group(p);cyl(mushroom,.38,.66,2.6,ivory,0,1.3,0);
   const cap=group(mushroom,0,2.58,0);
   ball(cap,1.62,ivory,0,-.06,0,1,.25,1);
   paint(ball(cap,1.82,0xe24053,0,.26,0,1,.58,1),14,.14,2);
   const spores=drift(p,0xffe28e);
   return t=>{mushroom.rotation.z=.091*sin(t*2);cap.rotation.z=.09*sin(t*2-.6);cap.position.y=2.61+.13*sin(t*2.5);spores(.22*t);};
  }
  if(i===VIRADA.world){
   const lantern=group(p,0,3.9,0);
   paint(cyl(lantern,.49,.76,1.64,ink,0,0,0,12),23,.46,3);
   for(const s of [-1,1])halo(lantern,s<0?.76:.49,s*.82);
   ball(lantern,.38,0xffcf62,0,-.89,0,1,1.22,1);
   crystal(lantern,.13,.32,0,-1.46,0,gold);
   return t=>{lantern.rotation.y=.39*t;lantern.position.y=4.32+.57*sin(1.46*t);lantern.rotation.z=.09*sin(t);};
  }
 }
 // Preserve the existing animation timelines. Attach details to their moving parents.
 function dress(zone,i,add){
  const nodes=[];
  zone.traverse(n=>{if(n.name)nodes.push(n);});
  for(const n of nodes){
   switch(n.name){
    case 'PopcornCookerScenery':shadow(n,1.95);break;
    case 'PressureCooker':
     paint(n.children[1],0,.08,2);halo(n,1.07,1.63);halo(n,.91,.31);
     break;
    case 'CornScoop':paint(n.children[0],0,.09);break;
    case 'BillowingHarborSail':paint(n,15,.12);break;
    case 'WindHarborSailboat':{
     for(const s of [-1,1]){
      const belt=torus(n,.29,.075,0xe24531,s*.88,.37,.41);belt.rotation.y=PI/2;
      for(const h of [-.29,.29])box(belt,.15,.16,.16,ivory,0,h,0);
     }
     break;
    }
    case 'NeonPyramid':paint(n.children[0],16,.47,4);break;
    case 'NeonTunnelShutter':paint(n,16,.31);break;
    case 'SphinxBody':{
     for(const cloth of n.children.filter(v=>v.isSkinnedMesh&&v.material.color.getHex()===0x426bb8)){
      // Keep the material instance whose opacity is animated by the sphinx rig.
      const uv=cloth.geometry.attributes.uv,boxUV=new T.Box2(),pt=new T.Vector2();
      for(let k=0;k<uv.count;k++)boxUV.expandByPoint(pt.fromBufferAttribute(uv,k));
      const size=boxUV.getSize(new T.Vector2());
      for(let k=0;k<uv.count;k++)uv.setXY(k,(uv.getX(k)-boxUV.min.x)/(size.x||1),(uv.getY(k)-boxUV.min.y)/(size.y||1));
      uv.needsUpdate=true;
      const original=cloth.material;paint(cloth,16,.19);const painted=cloth.material;
      add(n,()=>{painted.opacity=original.opacity;painted.depthWrite=original.depthWrite;});
     }
     break;
    }
    case 'BorealAuroraCurtain':{
     const fade=n.material.map;
     paint(n,17,0,3);
     const mat=n.material;
     // Move the original vertical fade to the alpha channel, retaining soft edges.
     const pixels=fade.image.data,mask=new Uint8Array(pixels.length);
     for(let k=0;k<pixels.length;k+=4)mask.fill(pixels[k+3],k,k+4);
     mat.alphaMap=new T.DataTexture(mask,1,fade.image.height);mat.alphaMap.magFilter=T.LinearFilter;mat.alphaMap.needsUpdate=true;
     mat.opacity=.92;break;
    }
    case 'ExpandingSpiralGalaxy':{
     const stars=n.getObjectByName('GalaxySpiralStars'),heart=n.children.find(v=>v.isMesh&&!v.isInstancedMesh);
     const nebula=disc(n,2.64,0,-.16,0x36115d);
     nebula.material=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
     paint(nebula,18);
     add(n,(t,quiet)=>{nebula.visible=!!nebula.material.map;nebula.material.opacity=.91*stars.material.opacity;
      nebula.rotation.z=quiet?0:t*.24;nebula.scale.setScalar(Math.max(.01,heart.scale.x));});
     break;
    }
    case 'IntegroArrivingTrain':{
     for(const part of n.children){
      if(part.isMesh&&part.material.color.getHex()===0x378c72)paint(part,19,.13);
      if(part.geometry?.type==='CylinderGeometry'){
       const rim=torus(part,.244,.038,gold,0,Math.sign(part.position.x)*-.102,0);rim.rotation.x=PI/2;
       for(let k=0;k<3;k++)box(rim,.49,.031,.038,ivory).rotation.z=k*PI/3;
      }
     }
     for(const s of [-1,1])for(const d of [-1,1]){
      box(n,.075,.058,2.85,gold,s*1.244,1.19,d*1.95);
      box(n,.081,.072,2.86,gold,s*1.238,2.12,d*1.95);
      for(const offset of [-.39,.39])box(n,.085,.67,.046,0x155055,s*1.24,1.65,d*1.95+offset);
      const trim=box(n,.04,.52,2.83,ink,s*1.234,.92,d*1.95);paint(trim,19,.15);
     }
     break;
    }
    case 'TrainSlidingDoor':paint(n,19,.12);break;
    case 'StationRobotPassenger':{
     paint(n.children[0],19,.18);
     const aerial=group(n,0,1.5,0);cyl(aerial,.026,.026,.22,gold,0,.1,0);
     ball(aerial,.073,mint,0,.23,0);add(n,t=>aerial.rotation.z=.34*sin(t*7));break;
    }
    case 'RisingFlamingStone':{
     paint(n.children[0],21,.38,2);const sparks=burst(group(n,0,1.17,0),0xffb332);
     add(n,t=>sparks(t*.91));break;
    }
    case 'FlameCrater':paint(n,21,.21);break;
    case 'RisingRockPyramid':paint(n.children[0],22,.06,4);break;
    case 'PyramidStoneChip':paint(n,22);break;
    case 'LittlePedregulho':paint(n.children[0].children[0],22,.12);break;
    case 'EgyptTorch':{
     paint(n,21,.73);const bowl=group(zone,n.position.x,n.position.y-.31,n.position.z);
     paint(cyl(bowl,.32,.16,.33,0xe0a757),22,.1,3);halo(bowl,.32,.15);
     const flame=ball(bowl,.12,0xffec8b,0,.6,0,1,2.4,1);
     add(bowl,t=>flame.rotation.z=.24*sin(t*6+bowl.position.y));break;
    }
   }
  }
 }
 // A low, continuous relief behind the rails, fading into the painted panorama.
 function backdrop(zone,i){
  const sea=i===7||i===15;
  const base=new T.Color([0,2,9,13,14,19].includes(i)?0x709424:worlds[i].ground);
  const tint=base.clone().lerp(new T.Color(worlds[i].sky),.47);
  const edge=TRACK_GROUND_WIDTH*.5;
  for(const side of [-1,1]){
   const relief=new T.PlaneGeometry(1,1,14,16),pos=relief.attributes.position,colors=[];
   for(let k=0;k<pos.count;k++){
    const u=.5+pos.getX(k),z=48*(pos.getY(k)-.5)-i*48;
    const w=sin(z*.245+u*8)+cos(z*.38+side*u*14)+.46*sin(z*.67-u*9);
    const h=sea?0:Math.min(1,u*7)*(.67+w*.41)*(1+u*1.35);
    pos.setXYZ(k,side*(edge-.06+56*u),h-.088,z);
    const c=base.clone().lerp(tint,u).multiplyScalar(1+w*(sea?.04:.087));
    colors.push(c.r,c.g,c.b,1-T.MathUtils.smoothstep(u,.22,.95));
   }
   relief.setAttribute('color',new T.Float32BufferAttribute(colors,4));
   const panel=new T.Mesh(relief,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false}));
   panel.material.forceSinglePass=true;panel.renderOrder=-2;panel.name='TrackBackdrop';zone.add(panel);
  }
 }
 function shadow(p,r){
  const shade=new T.Mesh(geo('side-shade',()=>{
   const g=new T.CircleGeometry(1,22),colors=[1,1,1,.53];
   for(let j=1;j<g.attributes.position.count;j++)colors.push(1,1,1,0);
   g.setAttribute('color',new T.Float32BufferAttribute(colors,4));return g;
  }),new T.MeshBasicMaterial({color:0x210e36,transparent:true,vertexColors:true,depthWrite:false}));
  shade.position.y=.037;shade.rotation.x=-PI/2;shade.scale.set(r,.81*r,1);p.add(shade);
 }
 function build(i){
  const zone=zones[i],steps=[];
  if(i<23)backdrop(zone,i);
  const add=(root,tick)=>steps.push({root,tick,phase:steps.length*1.97});
  if([0,15,16,17,18,19,21,22,EGYPT.world].includes(i))dress(zone,i,add);
  const event=i===VIRADA.world;
  if(i<=14||i===20||event){
   const count=event?8:i===0?1:3;
   for(const side of [-1,1])for(let j=0;j<count;j++){
    const z=event?-1919.9-j*13.2:-i*48-(i===0?24:i===13&&j===1?19:9+j*15+side*1.4);
    const x=side*(event?7.68:TRACK_HALF_WIDTH+(i===0?4.4:3.36));
    const p=group(zone,x,0,z);p.name='TracksideMotion';p.rotation.y=-side*.97;
    if(!event)shadow(p,i===0?2.94:2.1);
    add(p,vignette(i,p,j,side));
   }
  }
  built.set(i,steps);
 }
 function update(game,camera,quiet){
  const focus=game.inVirada()?VIRADA.world:game.inEgypt()?EGYPT.world:game.zone();
  const a=focus<23?Math.max(0,focus-1):focus,b=focus<23?Math.min(22,focus+1):focus;
  for(let i=a;i<=b;i++){
   if(!built.has(i))build(i);
   for(const {root,tick,phase} of built.get(i)){
    if(root.name==='TracksideMotion'){
     root.visible=Math.abs(root.position.z-camera.position.z)<69;
     if(!root.visible)continue;
    }
    tick((quiet?0:game.time)+phase,quiet);
   }
  }
 }
 return {update};
}


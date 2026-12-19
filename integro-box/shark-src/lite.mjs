// Canvas projects the same world, camera, actors and collisions as the GPU view.
import * as T from 'three';
import {SHOP,lengthFor} from './rules.mjs';
const TAU=Math.PI*2,colors=['#ff851e','#307ff5','#ffd330','#22ddb7','#ffb12c'];
export function liteRenderer(game){
 const el=game.canvas,c=el.getContext('2d',{alpha:false});
 if(!c)throw Error('Canvas unavailable');
 const reef=new Image();reef.src='./assets/shark/regions.webp';
 let w,h,ratio;
 function setSize(x,y){ratio=Math.min(window.devicePixelRatio||1,1.35);el.width=x*ratio;el.height=y*ratio;w=x;h=y;c.setTransform(ratio,0,0,ratio,0,0);}
 function circle(x,y,r,color){c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill();}
 const paths=new Map();
 function shape(path,color,line,width=.018){
  if(!paths.has(path))paths.set(path,new Path2D(path));const d=paths.get(path);
  c.fillStyle=color;c.fill(d);if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke(d);}
 }
 const line='#052d5e';
 function swim(color,angle,shark,phase,crown){
  const side=Math.cos(angle-game.yaw),front=Math.sin(angle-game.yaw);
  c.scale(side<0?-1:1,1);c.rotate(.06*Math.sin(phase));
  if(Math.abs(side)<.38){
   const away=front>0;
   const s=c.createRadialGradient(0,-.18,.02,0,0,.32);s.addColorStop(0,'#bcfaff');s.addColorStop(.55,color);s.addColorStop(1,'#04488c');
   shape('M-.1 0L-.44 .13Q-.4 .2 0 .105Q.4 .2 .44 .13L.1 0',color,line);
   circle(0,0,.24,line);circle(0,0,.225,s);
   shape('M-.215 .056Q0 .115 .215 .056Q.162 .238 0 .224Q-.165 .225-.215 .056','#fff7e3');
   if(shark)shape('M-.035-.161 L.01-.38 .045-.16',color,line);
   if(away){
    const sway=Math.sin(phase*1.6)*.094;
    c.save();c.translate(sway,.036);
    circle(0,0,.082,color);c.rotate(sway*2);
    shape('M0 .02 Q-.09-.12 .012-.25 Q.078-.18 .033 .03 Q.083 .143 .025 .24 Q-.067 .167 0 .02Z',s,line,.013);c.restore();
   }else{
    for(const x of [-.104,.104]){circle(x,-.048,.078,line);circle(x,-.048,.069,'white');circle(x,-.041,.052,'#081836');circle(x+.014,-.07,.016,'white');}
    shape('M-.13 .067Q0 .113 .13 .067Q0 .248-.13 .067','#5b1922',line,.012);
   }
   if(crown)shape('M-.12-.21L-.15-.34-.06-.27 0-.38 .06-.27 .15-.34 .12-.21Z','#ffd94c','#ef7d01');
   return;
  }
  const width=.57+.43*Math.abs(side);
  c.scale(width,1);c.save();
  c.translate(-.3,0);c.scale(.84+.2*Math.sin(phase*2),1);c.rotate(.2*Math.cos(phase));
  shape('M.12 0Q-.05-.06-.26-.22Q-.24-.08-.17 0L-.24 .17Q-.11 .16.12 0',color,line);c.restore();
  if(shark)shape('M-.21-.1Q-.09-.18-.15-.4Q.04-.33.1-.13',color,line);
  const g=c.createLinearGradient(0,-.23,0,.24);g.addColorStop(0,'#cffffe');g.addColorStop(.19,color);g.addColorStop(.61,shark?'#0e7db4':color);g.addColorStop(1,'#092f67');
  shape('M-.4 0Q-.02-.36.31-.18C.62 0 .42 .28.07 .22Q-.1 .2-.4 0',g,line);
  shape('M-.28 .039 Q-.04 .15 .24 .044 Q.38 .008 .463 .016 C.408 .28 .081 .32-.28 .039','#fff9e4');
  if(!shark)shape('M-.08-.156Q-.015 -.02-.07 .164L-.15 .134Q-.079 .01-.16-.123Z','#fff9ed');
  shape('M.02 .05Q-.11 .23-.27 .24Q-.21 .12-.18 .043',color,line);
  if(shark){c.strokeStyle='#053565';c.lineWidth=.014;for(let k=0;k<3;k++){const x=.045-k*.043;c.beginPath();c.moveTo(x,-.065);c.quadraticCurveTo(x-.027,-.02,x,.026);c.stroke();}}

  shape('M.15 .049Q.24 .165 .425 .062Q.27 .285 .15 .049','#591a37',line,.01);
  shape('M.21 .09l.03 .045 .027-.031 .045 .035 .026-.04','#fff');
  circle(.244,-.06,.112,line);circle(.248,-.055,.099,'white');circle(.28,-.048,.073,'#e7841d');circle(.279,-.061,.062,'#041439');circle(.3,-.09,.024,'white');circle(.253,-.041,.011,'#80f5ff');
  if(crown)shape('M.05-.25L.025-.42 .12-.34 .18-.47 .23-.34 .35-.421 .3-.23Z','#ffd94c','#df7401');
 }
 function render(){
  const {camera,position,region,time:t,p}=game;camera.updateMatrixWorld();
  const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#3ae0f9');g.addColorStop(.42,'#0976a8');g.addColorStop(1,'#021735');c.fillStyle=g;c.fillRect(0,0,w,h);
  if(reef.naturalWidth){
   const size=reef.naturalWidth/3,unit=Math.max(w,h)*1.23;
   c.globalAlpha=.81;c.drawImage(reef,size*(region%3)+2,Math.floor(region/3)*size+2,size-4,size-4,(w-unit)/2+Math.sin(game.yaw+position.x*.004)*unit*.08,(h-unit)/2+(position.y-48)*.0016*unit,unit,unit);c.globalAlpha=1;
  }
  const veil=c.createLinearGradient(0,0,0,h);veil.addColorStop(0,'#07376a1a');veil.addColorStop(.5,'#06376977');veil.addColorStop(1,'#011b42b8');c.fillStyle=veil;c.fillRect(0,0,w,h);
  for(let k=0;k<76;k++)circle((k*89.3+Math.sin(t+k)*11)%w,h-(k*137+t*(6+k%12))%h,.8+k%3*.75,'#bdffff70');
  const queue=[],focal=h*camera.projectionMatrix.elements[5]/2;
  function add(pos,len,draw,hero=false){
   const v=pos.clone().applyMatrix4(camera.matrixWorldInverse),depth=-v.z;
   if(depth<=.4||depth>145)return;
   const k=focal/depth,x=w/2+v.x*k,y=h/2-v.y*k,r=Math.min(len*k,Math.min(w,h)*.79);
   if(x<-r||y<-r||x>w+r||y>h+r||r<2)return;
   queue.push({x,y,r,draw,depth,hero});
  }
  for(const f of game.fish)if(f.rig.group.visible)add(f.rig.group.position,lengthFor(f.level),()=>swim(colors[f.school%5],f.rig.group.rotation.y,f.rig.species==='shark',t*5+f.phase,false));
  for(const a of game.algae.plants)if(!a.cooldown)add(a.group.position,2.6,()=>{
   c.rotate(.15*Math.sin(t*2+a.phase));circle(0,0,.55,'#8dff8c30');
   for(let n=-1;n<=1;n++){c.save();c.translate(0,.4);c.rotate(n*.55);shape('M0 0Q-.2-.34 0-.81Q.2-.46 0 0','#51ee57','#cbff87',.025);circle(0,-.8,.057,'#fcff81');c.restore();}
  });
  for(const q of game.pearls)add(q.mesh.position,1.6,()=>{circle(0,0,.72,'#ffe47740');circle(0,0,.47,'#fff9ab');circle(0,.02,.4,'#ffab09');circle(-.1,-.12,.23,'#ffea53');circle(-.12,-.16,.13,'white');});
  if(game.fishing)add(new T.Vector3().copy(game.fishing.position),5,()=>{c.strokeStyle='#ffc851';c.lineWidth=.04;c.strokeRect(-.5,-.4,1,.8);for(let i=0;i<4;i++)c.strokeRect(-.5+i*.25,-.4,.25,.8);});
  for(const b of game.bursts)add(b.mesh.position,.22,()=>{circle(0,0,.45,'#bcffff40');c.strokeStyle='#d1feffae';c.lineWidth=.045;c.stroke();});
  if(!game.firstPerson)add(game.player.group.position,lengthFor(p.level)*1.14,()=>{
   if(game.invincible>0||p.shields){circle(0,0,.62,'#6ffbff28');c.strokeStyle='#a5ffffc0';c.lineWidth=.009;c.stroke();}
   swim('#'+SHOP.find(item=>item.id===p.skin).color.toString(16).padStart(6,'0'),game.heading,true,t*3,p.accessories.includes('crown'));
  },true);
  queue.sort((a,b)=>b.depth-a.depth);
  for(const item of queue){c.save();c.translate(item.x,item.y);c.scale(item.r,item.r);c.globalAlpha=item.hero?1:Math.max(.16,Math.min(1,1.35-item.depth/106));item.draw();c.restore();}
 }
 return {setSize,render,setPixelRatio(){},setClearColor(){},dispose(){reef.removeAttribute('src');paths.clear();}};
}

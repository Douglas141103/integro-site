import {point,random,key,dirs,worldOf} from './engine.mjs?v=60a';
const TAU=Math.PI*2;
const palettes=[
 ['#031420','#0b3e46','#22736d','#55cf9c','#56f8dd','#258747','#94ec57'],
 ['#0a0922','#28204b','#574887','#b087eb','#9beeff','#4763ce','#ff97ce'],
 ['#071128','#172e59','#235888','#51b8d5','#8cffe1','#128d90','#67ebf3'],
 ['#1e0e18','#592236','#943f35','#ff9449','#ffeb85','#cb512e','#ffdb5d'],
 ['#071c1b','#1f4437','#558148','#aeed6e','#f4ffc1','#299346','#ccf77e'],
 ['#071b30','#124159','#4587a1','#93d7ff','#f1ffff','#3871a9','#abfff9'],
 ['#251124','#5b244e','#a24470','#fe8ca0','#ffed95','#cf5b91','#ffd4a3'],
 ['#17112a','#3b2758','#664fa5','#8e9ffe','#4dfff0','#6958b1','#9effee'],
 ['#1b161e','#583726','#986230','#fac85b','#fffcbe','#b77124','#fff181'],
 ['#090e24','#25325b','#2a687b','#3be8cc','#ffd365','#977036','#ffda5d']
];
let c,colors;
function disk(x,y,r,fill,h=r){
 c.fillStyle=fill;c.beginPath();c.ellipse(x,y,r,h,0,0,TAU);c.fill();
}
function poly(fill,...v){
 c.fillStyle=fill;c.beginPath();c.moveTo(v[0],v[1]);for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);c.closePath();c.fill();
}
function grad(y1,y2,...a){
 const g=c.createLinearGradient(0,y1,0,y2);a.forEach((s,i)=>g.addColorStop(i/(a.length-1),s));return g;
}
function shine(x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');disk(x,y,r,g);
}
function stroke(x,y,u,v,w,col){
 c.lineCap='round';c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function leaf(x,y,angle,s){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);
 poly(colors[5],0,0,.15,-.29,.02,-.65,-.15,-.32);
 poly(colors[6],0,0,.02,-.65,-.15,-.32);
 c.restore();
}
function block(n,edges){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
 const prev=c;c=canvas.getContext('2d');c.scale(96,96);
 const rand=random(n*543+908);
 c.fillStyle=colors[0];c.fillRect(0,0,1,1);
 const rect=(y,h,r,col)=>{c.fillStyle=col;c.beginPath();c.roundRect(.012,y,.976,h,r);c.fill()};
 rect(.02,.97,.1,grad(0,1,colors[2],colors[1],'#031822'));
 rect(.005,.85,.08,grad(0,.85,colors[3],colors[1],colors[2]));
 rect(.044,.776,.075,grad(.04,.85,colors[2],colors[1]));
 for(let j=0;j<28;j++){
   let x=.09+.8*rand(),y=.095+.63*rand();
   disk(x,y,.006+rand()*.027,j%4?'#001c293e':'#afffde25',.005+rand()*.018);
 }
 if(n%3===0){
   c.save();c.translate(.5,.43);c.rotate(Math.PI/4);
   c.lineWidth=.04;c.strokeStyle='#02142299';c.strokeRect(-.17,-.17,.34,.34);
   c.fillStyle=colors[3]+'88';c.fillRect(-.07,-.07,.14,.14);c.restore();
 }else{
   const x=.22+rand()*.5;
   poly('#03162388',x,0,x-.08,.19,x+.035,.24,x-.02,.52,x+.1,.22,x-.01,.16,x+.046,0);
 }
 for(let d=0;d<4;d++)if(edges&(1<<d)){
   c.save();c.translate(.5,.5);c.rotate(d*Math.PI/2);
   stroke(.46,-.39,.46,.39,.04,colors[3]+'bb');
   stroke(.48,-.38,.48,.06,.02,colors[4]+'99');c.restore();
 }
 if(rand()<.35){
   const x=rand()<.5?.16:.85;
   for(let j=0;j<6;j++)leaf(x,.22,-1.22+j*.52,.18+rand()*.35);
   if(rand()<.45){shine(x,.18,.29,colors[4]+'99');disk(x,.18,.056,colors[4]);}
 }
 c=prev;return canvas;
}
function star(x,y,r,fill){
 const v=[];for(let i=0;i<10;i++){const a=i*TAU/10-Math.PI/2,s=i%2?r*.52:r;v.push(x+s*Math.cos(a),y+s*Math.sin(a))}
 poly(fill,...v);
}
function crystal(x,y,kind,t){
 c.save();c.translate(x,y+.038*Math.sin(t*3+x*1.2+y*.7));
 if(kind==='star'){
   shine(0,0,.7,'#ffac16a0');star(0,0,.36,'#ff810e');star(0,-.033,.34,grad(-.33,.24,'#fffbd3','#ffef6d','#ff9f13'));star(-.04,-.066,.16,'#fff7ae');
 }else if(kind==='ice'){
   shine(0,0,.7,'#57beffbb');disk(0,0,.29,'#508bff');disk(0,0,.25,'#52d8ff');
   for(let j=0;j<6;j++){stroke(0,0,0,-.21,.04,'white');stroke(0,-.11,.07,-.16,.03,'white');stroke(0,-.11,-.07,-.16,.03,'white');c.rotate(TAU/6)}
 }else{
   const s=.16+.017*Math.cos(t*3+x+y);c.scale(s,s);
   shine(0,0,2.3,'#29ffd66e');
   poly('#22dfc6',-1,-.25,-.54,-.82,.54,-.82,1,-.25,0,1);
   poly('#cbfff7',-1,-.25,-.54,-.82,.54,-.82,.35,-.25);
   poly('#48ffdd',-.52,-.25,.52,-.25,0,1);
   poly('#00aca7',.52,-.25,1,-.25,0,1);
   poly('#ffffff',-.7,-.29,-.29,-.7,.07,-.29);
 }
 c.restore()
}
function axolotl(x,y,t,dir){
 c.save();c.translate(x,y+.034*Math.sin(t*5));
 shine(0,0,1.04,'#ffa7119c');
 c.rotate(dir===0?.12:dir===2?-.12:0);
 for(const sign of [-1,1]){
   c.save();c.scale(sign,1);
   for(let j=-1;j<=1;j++){
    const dx=.51-.06*Math.abs(j),dy=-.03+j*.24+Math.sin(t*4+j)*.025;
    stroke(.24,j*.11,dx,dy,.15,'#ee3d51');stroke(.23,j*.11-.02,dx,dy-.02,.093,'#ff8d70');
    disk(dx,dy-.04,.035,'#ffc392');
   }
   disk(.19,.285,.102,'#f68416',.132);disk(.19,.265,.09,'#ffca14',.11);
   c.restore();
 }
 disk(0,-.01,.4,'#fb7e0e',.35);
 disk(0,-.04,.395,grad(-.38,.29,'#fff79c','#ffe421','#ffb203'),.336);
 for(const sign of [-1,1]){
   disk(sign*.18,-.055,.074,'#34151b',.099);
   disk(sign*.18-.021,-.094,.029,'white');
   disk(sign*.26,.067,.07,'#ff9252',.035);
 }
 disk(0,.065,.088,'#67221f',.076);disk(0,.102,.058,'#ff8075',.032);
 disk(-.088,-.277,.103,'#fffeca',.03);
 c.restore();
}
function snake(r,t){
 if(r.practice||!r.started)return;
 const at=r.head,ice=r.ice>0;
 const pos=d=>d<0?{x:Math.max(-.28,d*.15),y:0}:point(r.trail,d);
 const head=pos(at);
 const main=ice?'#5edbff':'#ff483e',edge=ice?'#2555ba':'#940926',light=ice?'#d7ffff':'#ff9654';
 if(at<0){shine(0,0,1.3,'#fb2d2977');if(at< -.35)return}
 for(let i=32;i>=0;i--){
   const d=at-i*.398;if(d< -.35)continue;
   const p=pos(d),q=pos(d+.08),s=Math.min(1,(34-i)/8);
   c.save();c.translate(p.x,p.y);c.scale(s,s);c.rotate(Math.atan2(q.y-p.y,q.x-p.x));
   disk(0,0,.375,'#450e31',.347);
   disk(0,-.01,.36,grad(-.31,.32,light,main,edge,'#490d38'),.309);
   poly(edge,-.23,-.25,.04,0,-.23,.25,-.055,0);
   poly(light,-.19,-.23,.1,0,-.01,-.177);
   c.restore();
 }
 const q=pos(at-.18),a=at<=0?0:Math.atan2(head.y-q.y,head.x-q.x);
 c.save();c.translate(head.x,head.y);c.rotate(a);
 shine(0,0,1,main+'80');
 for(const s of [-1,1]){
   c.save();c.scale(1,s);
   poly(edge,-.62,.45,-.24,.04,.31,.2,-.18,.46);
   poly(light,-.58,.42,-.24,.09,-.14,.27);
   poly('#ffebba',.33,.29,.59,.205,.26,.14);
   c.restore();
 }
 disk(0,0,.48,grad(-.4,.4,light,main,edge),.41);
 for(const s of [-1,1]){
   c.save();c.scale(1,s);
   poly('#460726',-.19,.35,.08,.31,.32,.11,-.03,.172);
   poly('#fff546',-.108,.3,.09,.27,.24,.15,-.02,.2);
   poly('#351526',.038,.28,.075,.18,.13,.23);
   disk(.37,.084,.034,'#6c0a23');c.restore();
 }
 poly(light,-.37,0,-.14,-.13,.08,0,-.14,.13);
 c.restore();
}
export class Scene{
 constructor(canvas){
  this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});this.particles=[];this.tiles=new Map();
 }
 set(r){
   this.r=r;this.particles=[];this.tiles.clear();this.layer=null;this.x=1.25;this.y=1.35;
   colors=palettes[worldOf(r.level)];
 }
 burst(p,kind){
   const color=kind==='star'?'#ffce2f':kind==='gem'?'#6affed':kind==='caught'||kind==='thorn'?'#ff4757':'#fff3a8';
   for(let i=0;i<(kind==='win'?70:kind==='gem'?4:12);i++){
     const a=Math.random()*TAU,s=(kind==='win'?10:4)*Math.random();
     this.particles.push({x:p.x,y:p.y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:kind==='win'?1.1:.38,color});
   }
 }
 draw(dt,t){
   const r=this.r,p=r.hero,w=innerWidth,h=innerHeight,dpr=Math.min(2,devicePixelRatio||1);
   c=this.ctx;
   if(this.canvas.width!==Math.round(w*dpr)||this.canvas.height!==Math.round(h*dpr)){
     this.canvas.width=Math.round(w*dpr);this.canvas.height=Math.round(h*dpr);
   }
   const unit=Math.min(86,Math.max(26,Math.min(w/10.5,h/9.4))),k=unit*dpr;
   const mx=w/unit/2,my=h/unit/2;
   const focus=r.path[Math.min(r.path.length-1,r.progress+3)];
   const f=1-Math.exp(-dt*10);
   this.x+=(p.x+(focus.x-p.x)*.29-this.x)*f;this.y+=(p.y+(focus.y-p.y)*.25-this.y)*f;
   c.setTransform(k,0,0,k,(mx-this.x)*k,(my+.35-this.y)*k);
   const x0=Math.floor(this.x-mx)-1,y0=Math.floor(this.y-my)-2;
   c.fillStyle=colors[0];c.fillRect(x0,y0,2*mx+3,2*my+4);
   // Redraw the static masonry only when the camera leaves the padded area.
   const cols=Math.ceil(mx*2)+12,rows=Math.ceil(my*2)+12,size=Math.min(100,Math.ceil(k));
   if(!this.layer||this.cols!==cols||this.rows!==rows||this.size!==size||
       Math.abs(this.x-this.cx)>4||Math.abs(this.y-this.cy)>4){
     this.cx=Math.round(this.x);this.cy=Math.round(this.y);
     const firstX=this.cx-Math.floor(cols/2),firstY=this.cy-Math.floor(rows/2);
     this.fx=firstX-.5;this.fy=firstY-.5;
     if(!this.layer||this.cols!==cols||this.rows!==rows||this.size!==size){
       this.layer=document.createElement('canvas');this.layer.width=cols*size;this.layer.height=rows*size;
       this.cols=cols;this.rows=rows;this.size=size;
     }
     c=this.layer.getContext('2d',{alpha:false});
     c.setTransform(size,0,0,size,-this.fx*size,-this.fy*size);
     c.fillStyle=colors[0];c.fillRect(this.fx,this.fy,cols,rows);
     const finds=(x,y)=>r.cells.has(key(x,y));
     for(let y=firstY;y<firstY+rows;y++)for(let x=firstX;x<firstX+cols;x++){
       const n=Math.abs((Math.imul(x,53719)^Math.imul(y,3911))%31);
       if(finds(x,y)){
         c.fillStyle='#020b18';c.fillRect(x-.51,y-.51,1.02,1.02);
         if(n%2)disk(x+.21,y+.27,.05,'#113147');
         continue;
       }
       let edges=0;
       for(let d=0;d<4;d++)if(finds(x+dirs[d][0],y+dirs[d][1]))edges|=1<<d;
       const rim=edges||finds(x-1,y-1)||finds(x+1,y+1)||finds(x+1,y-1)||finds(x-1,y+1);
       const id=(n%12)*16+edges;
       if(!this.tiles.has(id))this.tiles.set(id,block(n%12,edges));
       c.globalAlpha=rim?1:.105+(n%4)*.035;
       c.drawImage(this.tiles.get(id),x-.505,y-.505,1.01,1.01);c.globalAlpha=1;
       if(!rim&&n%6===0){
         c.globalAlpha=.55;for(let j=0;j<5;j++)leaf(x,y,1.3*j+x,.52+.15*j);c.globalAlpha=1;
       }
     }
     c=this.ctx;
   }
   c.drawImage(this.layer,this.fx,this.fy,cols,rows);
   for(const v of r.cells.values()){
     const {x,y,index,kind}=v;
     if(Math.abs(x-this.x)>mx+1||Math.abs(y-this.y)>my+2)continue;
     if(kind==='exit'){
       shine(x,y,1.4,'#86ffbaba');
       for(let j=0;j<3;j++){
         const a=t*2+j*TAU/3;c.beginPath();c.arc(x,y,.39,a,a+1.65);c.strokeStyle='#79ffdf';c.lineWidth=.081;c.stroke();
       }disk(x,y,.245,grad(y-.2,y+.2,'#fff','#40edbb'));
     }else if(kind==='thorn'){
       shine(x,y,.94,'#ff21518c');
       for(let j=0;j<8;j++){c.save();c.translate(x,y);c.rotate(j*TAU/8+t*.45);poly('#ff4f66',-.16,-.13,0,-.44,.16,-.13);c.restore()}
       disk(x,y,.23,'#601533');stroke(x-.1,y-.1,x+.1,y+.1,.057,'white');stroke(x+.1,y-.1,x-.1,y+.1,.057,'white');
     }else if(index>0&&(r.started||index!==1)&&!r.visited.has(index))crystal(x,y,kind,t);
   }
   for(let i=0;i<44;i++){
     const x=this.x+mx*2*((i*.61803+t*.003)%1-.5),y=this.y+my*2*((i*.337-t*.013%1+1)%1-.5);
     disk(x,y,.018+.012*Math.cos(i+t*2),colors[4]+'92');
   }
   for(let i=13;i>0;i--){
     const d=r.at-i*.18;if(d<0||d<=r.head)continue;
     const q=point(r.trail,d);disk(q.x,q.y,(14-i)*.018,'#ffbd1948');
   }
   snake(r,t);
   for(const b of this.particles){b.life-=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.vy+=6*dt;disk(b.x,b.y,Math.max(0,Math.min(.065,b.life*.15)),b.color)}
   this.particles=this.particles.filter(b=>b.life>0);
   axolotl(p.x,p.y,t,r.dir);
   if(!r.started){
     for(let i=0;i<2;i++){
       const x=p.x+.73+i*.26+.085*Math.sin(t*5);
       stroke(x,p.y-.18,x+.15,p.y,.085,'#ffe256');stroke(x,p.y+.18,x+.15,p.y,.085,'#ffe256');
     }
   }
   c.setTransform(1,0,0,1,0,0);
   const g=grad(0,this.canvas.height,'#010919f5','#01091916','#01091900','#01091926','#020818e8');
   c.fillStyle=g;c.fillRect(0,0,this.canvas.width,this.canvas.height);
   if(!r.practice&&r.started&&r.gap<4&&!r.done&&!r.ice){
     c.strokeStyle='rgba(255,46,60,'+(.45+.3*Math.cos(t*12))+')';c.lineWidth=10*dpr;c.strokeRect(0,0,w*dpr,h*dpr);
   }
 }
}

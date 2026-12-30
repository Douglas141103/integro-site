// The illustrated book is also the static fallback. Only the exposed planet,
// the orbital light and the neural connections are drawn on this canvas.
import atlas from 'world-atlas/countries-110m.json'
import {feature} from 'topojson-client'
import {geoEquirectangular,geoPath} from 'd3-geo'
const tau=2*Math.PI,{sin,cos,sqrt}=Math
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
let texture
function worldTexture(){
 if(texture)return texture
 const surface=document.createElement('canvas')
 surface.width=1024;surface.height=512
 const c=surface.getContext('2d',{willReadFrequently:true})
 const projection=geoEquirectangular().scale(1024/tau).translate([512,256])
 c.beginPath()
 geoPath(projection,c)(feature(atlas,atlas.objects.land||atlas.objects.countries))
 c.fill()
 texture=c.getImageData(0,0,1024,512).data
 return texture
}
// Precompute the inverse projection, ambient shading and paper grain once per size.
// Rotation then requires just one lookup per illuminated pixel.
function planet(size){
 const map=worldTexture(),surface=document.createElement('canvas')
 surface.width=surface.height=size
 const c=surface.getContext('2d'),pixels=c.createImageData(size,size),rgba=pixels.data
 const count=size*size,lon=new Int16Array(count),rows=new Int32Array(count),light=new Float32Array(count)
 let seed=913
 for(let j=0,k=0;j<size;j++)for(let i=0;i<size;i++,k++){
  const a=(2*i+1)/size-1,b=(2*j+1)/size-1,z=sqrt(1-a*a-b*b)
  if(!(z>0)){rows[k]=-1;continue}
  const x=.98384*a-.17903*b,y=.17903*a+.98384*b
  const h=y*.99027-z*.13917
  rows[k]=Math.min(511,Math.floor((.5+Math.asin(Math.min(1,h))/Math.PI)*512))*1024
  lon[k]=Math.round((.5+Math.atan2(x,z*.99027+y*.13917)/tau)*1024)
  seed=seed*16807%2147483647
  light[k]=.65+.32*z-.28*b+.10*a+.12*(seed/2147483647-.5)
  rgba[4*k+3]=255
 }
 return (ctx,t)=>{
  const offset=Math.round(1024*(t/12-.185))
  for(let k=0;k<count;k++){
   if(rows[k]<0)continue
   const l=map[4*(rows[k]+((lon[k]+offset)&1023))+3]/255,f=light[k],p=k*4
   rgba[p]=(5+77*l)*f
   rgba[p+1]=(48+126*l)*f
   rgba[p+2]=(132-47*l)*f
  }
  c.putImageData(pixels,0,0)
  ctx.drawImage(surface,171,58,411,411)
 }
}
// Two lobes, with a small bridge joining their internal pathways.
const cells=[[359,109],[325,111],[296,127],[264,147],[244,176],[230,210],[238,242],[260,264],[290,279],[310,308],[342,311],[361,290],[359,245],[362,198],[361,153],[320,157],[282,181],[275,225],[322,207],[316,259]]
const connections=[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8],[8,9],[9,10],[10,11],[11,12],[12,13],[13,14],[14,0],[0,15],[1,15],[2,15],[3,16],[4,16],[5,17],[6,17],[7,17],[8,19],[9,19],[10,19],[11,19],[12,19],[12,18],[13,18],[14,15],[15,16],[15,18],[16,17],[16,18],[17,18],[17,19],[18,19]]
const paths=[[9,19,17,16,15,0],[5,17,18,13,14,0],[3,4,5,6,7,8,9],[0,1,2,15,18,12,11]]
function network(c,t,level){
 const glow=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
 const line=(a,b)=>{c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1])}
 const sides=[]
 c.lineCap='round';c.lineJoin='round'
 for(const sign of [1,-1]){
  const pts=cells.map(([x,y],i)=>{
   const u=x-375,v=y-202,r=sqrt(u*u+v*v),a=Math.atan2(v,u)
   const d=1-level
   const xx=u+cos(a)*d*(162-r),yy=v+sin(a)*d*(162-r)
   return [375+sign*(xx+3*sin(i+t*2)),202+yy+3*cos(t*2+i)]
  })
  sides.push(pts)
  c.beginPath();for(let i=0;i<15;i++)c.lineTo(...pts[i]);c.closePath()
  c.fillStyle='#006963';c.fill()
  c.strokeStyle='#82fce0';c.lineWidth=4;c.stroke()
  c.beginPath()
  for(const [a,b] of connections)line(pts[a],pts[b])
  c.strokeStyle='#58dbc5';c.lineWidth=2.9;c.stroke()
  pts.forEach(([x,y],i)=>{
   const r=5.2+1.8*sin(t*4+sign*i)
   glow(x,y,r*2.1,'#44fac753');glow(x,y,r,i%5===0?'#ffac5b':'#dbfff4')
  })
  for(let i=0;i<paths.length;i++){
   const route=paths[i],s=(t*.5+i*.31+sign*.11+2)%1*(route.length-1),j=Math.floor(s)
   const [x,y]=pts[route[j]],[a,b]=pts[route[j+1]],q=s-j
   const X=x+(a-x)*q,Y=y+(b-y)*q
   c.strokeStyle='#faffc7';c.lineWidth=4;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
   glow(X,Y,15,'#fff49645');glow(X,Y,7,'#fff6aa');glow(X,Y,3.5,'white')
  }
 }
 c.strokeStyle='#9effef';c.lineWidth=3
 for(const i of [12,13]){
  const [a,b]=sides.map(pts=>pts[i])
  c.beginPath();line(a,b);c.stroke()
  glow(a[0]+(b[0]-a[0])*(.5+.5*sin(5*t+i)),a[1],4,'#fff6aa')
 }
}
function paintScene(canvas){
 const ctx=canvas.getContext('2d')
 // The opening in the original illustration is in 750 × 500 design units.
 const aperture=new Path2D('M174 254 Q179 236 190 229 Q206 219 234 220 Q206 195 184 213 L190 196 Q225 196 240 162 L205 160 C260 54 401 30 501 100 Q516 127 546 129 Q566 161 575 201 L510 233 L514 253 L524 253 L519 293 Q486 267 456 315 Q415 313 375 376 Q343 330 293 326 Q274 254 225 248 Q201 240 174 254Z')
 const orbit=new Path2D('M228 254 C341 231 478 191 551 151')
 let surface
 function star(x,y,r){
  ctx.beginPath();ctx.moveTo(x,y-r)
  for(let i=0;i<4;i++){
   const a=i*Math.PI/2
   ctx.quadraticCurveTo(x+(cos(a)+sin(a))*r*.14,y+(sin(a)-cos(a))*r*.14,x+cos(a)*r,y+sin(a)*r)
  }
  ctx.fillStyle='#ffdc70';ctx.fill()
 }
 return time=>{
  const t=time%12,w=canvas.width,h=canvas.height
  if(!surface)surface=planet(Math.min(440,Math.max(120,Math.round(w*.55))))
  ctx.setTransform(w/750,0,0,h/500,0,0)
  ctx.clearRect(0,0,750,500)
  const level=ease((t-2.6)/1.8)*(1-ease((t-8.1)/1.8))
  ctx.save();ctx.clip(aperture)
  surface(ctx,t)
  ctx.lineWidth=5;ctx.strokeStyle='#ffebbc';ctx.stroke(orbit)
  if(level>0){
   ctx.globalAlpha=level*.86;ctx.fillStyle='#002950';ctx.fillRect(150,50,455,340)
   ctx.globalAlpha=level;network(ctx,t,level)
  }
  ctx.restore()
  for(const [x,y,r] of [[265,35,23],[239,77,12],[662,122,16],[641,155,11]]){
   star(x,y,r*(.55+.5*cos(3*tau*t/12+x)))
  }
  // A signal follows the book illustration's orbital ribbon.
  const phase=t/4%1
  ctx.save()
  ctx.globalAlpha=(1-level)*Math.min(1,phase*12,(1-phase)*12)
  for(let i=12;i>=0;i--){
   const u=phase-i*.004
   if(u<0)continue
   const first=u<.72,p=first?u/.72:(u-.72)/.28,v=1-p
   const x=first?228*v**3+3*341*v*v*p+3*478*v*p*p+551*p**3:551*v**3+3*602*v*v*p+3*661*v*p*p+631*p**3
   const y=first?254*v**3+3*231*v*v*p+3*191*v*p*p+151*p**3:151*v**3+3*128*v*v*p+3*91*v*p*p+83*p**3
   const r=1-i/14
   ctx.fillStyle=i?'#ffbd52a0':'#ff903b';ctx.beginPath();ctx.arc(x,y,9*r,0,tau);ctx.fill()
   if(!i)star(x,y,17)
  }
  ctx.restore()
 }
}
export function animateCover(canvas){
 const button=canvas.parentElement,motion=matchMedia('(prefers-reduced-motion: reduce)')
 let paint,visible=true,frame=0,elapsed=0,previous=0,disposed=false,ready=false
 let playing=button.dataset.playing===undefined?!motion.matches:button.dataset.playing==='true'
 function tick(now){
  frame=0
  if(disposed||!playing||!visible||document.hidden||!ready)return
  if(!previous||now-previous>=32){
   if(previous)elapsed+=Math.min(100,now-previous)/1000
   previous=now
   paint(elapsed)
  }
  frame=requestAnimationFrame(tick)
 }
 function sync(){
  cancelAnimationFrame(frame);frame=0;previous=0
  button.setAttribute('aria-pressed',String(playing))
  if(playing&&visible&&!document.hidden&&ready)frame=requestAnimationFrame(tick)
 }
 function resize(){
  const ratio=Math.min(devicePixelRatio||1,2.5)
  const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio)
  ready=!!(w&&h)
  if(ready&&(canvas.width!==w||canvas.height!==h||!paint)){
   canvas.width=w;canvas.height=h
   paint=paintScene(canvas)
   if(playing||elapsed)paint(elapsed)
  }
  sync()
 }
 const toggle=()=>{playing=!playing;button.dataset.playing=String(playing);sync()}
 const preference=()=>{delete button.dataset.playing;playing=!motion.matches;sync()}
 const size=new ResizeObserver(resize)
 const onScreen=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()})
 button.addEventListener('click',toggle)
 motion.addEventListener('change',preference)
 document.addEventListener('visibilitychange',sync)
 size.observe(button);onScreen.observe(button);resize()
 return ()=>{
  disposed=true;cancelAnimationFrame(frame)
  size.disconnect();onScreen.disconnect()
  button.removeEventListener('click',toggle)
  motion.removeEventListener('change',preference)
  document.removeEventListener('visibilitychange',sync)
 }
}

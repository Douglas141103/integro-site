import grid from './grid.js'
const turn=Math.PI*2, rad=Math.PI/180, {cos,sin,sqrt,pow}=Math, raw=atob(grid),dots=[],neurons=[],edges=[]
let seed=16
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t)
for(let lat=-87,k=0;lat<88;lat+=2){
 let n=Math.round(188*cos(lat*rad))
 for(let i=0;i<n;i++,k++){
  let a=(i+.5)/n*turn-Math.PI, y=-sin(lat*rad),r=cos(lat*rad),l=raw.charCodeAt(k>>3)&1<<(7-k%8)
  if(l||i%2===0&&lat%4===1)dots.push([a,y,r,!!l])
 }
}
for(let i=0;i<168;i++){
 let sign=i%2===0?1:-1,a=rand()*turn,d=sqrt(rand()),y=sin(a)*d,x=sign*(.075+(.51+.49*cos(a)*d)*1.05)
 let p=[x*(1-.24*y*y),y*.86+.12*Math.abs(x)-.07,rand()*2-1];neurons.push(p)
 let near=neurons.slice(0,-1).map((q,k)=>[k,(p[0]-q[0])**2+(p[1]-q[1])**2+(q[2]-p[2])**2*.06]).sort((u,v)=>u[1]-v[1])
 for(let [k,dist] of near.slice(0,4))if(dist<.32)edges.push([i,k])
}
export function globe(canvas,intro=false){
 const c=canvas.getContext('2d'),start=performance.now(),reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
 let last=0,frame
 function draw(now){
  if(!canvas.isConnected)return
  let t=(now-start)/1000
  const transfer=intro==='transfer',loop=intro==='loop'||transfer
  if(transfer)t*=1.86
  if(loop)t=t%4.2
  if(!reduced&&(!intro||loop||t<3.25))frame=requestAnimationFrame(draw)
  if(now-last<(intro?23:48)&&last)return
  last=now
  if(!canvas.clientWidth)return
  const px=Math.min(devicePixelRatio||1,2.5),w=Math.round(canvas.clientWidth*px),h=Math.round(canvas.clientHeight*px)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const m=intro?ease((t-.85)/1.08)*(loop?1-ease((t-2.8)/1.05):1):0,collapse=intro&&!loop?ease((t-2.35)/.65):0,r=h*.392*(1-collapse*.91)
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);c.translate(w/2,h/2);c.scale(r,r)
  const phi=.84+t*(loop?turn/4.2:intro?1.02:.135)
  function line(x,y,X,Y,col,b=.006){c.strokeStyle=col;c.lineWidth=b;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
  function dot(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,turn);c.fill()}
  if(m<1){
   c.globalAlpha=1-m
   let grad=c.createRadialGradient(-.32,-.48,.06,.01,0,1)
   grad.addColorStop(0,'#ffffff');grad.addColorStop(.58,'#eafff4');grad.addColorStop(.88,'#b4f1d55f');grad.addColorStop(1,'#79dcb687')
   dot(0,0,1,grad)
   c.save();c.rotate(-.27);c.lineWidth=.006
   for(let i=0;i<3;i++){
    c.strokeStyle=['#44bc8e92','#6ab99b50','#25b78550'][i];c.beginPath();c.ellipse(0,0,1.59-i*.12,.41+i*.055,i*.22-.12,0,turn);c.stroke()
   }
   c.restore()
   for(let k=0;k<dots.length;k++){
    const [a,y,r,land]=dots[k],z=cos(a+phi)*r
    if(z<0)continue
    const x=sin(a+phi)*r
    let [u,v]=neurons[k%neurons.length]
    c.globalAlpha=(1-m)*(.26+z*.74)
    dot((x*.986+y*.165)*(1-m)+u*m,(y*.986-x*.165)*(1-m)+v*m,land?.016+.004*z:.008,land?(y+x*.8>-.18?'#008459':'#16ae75'):'#6ad9ab')
   }
   c.globalAlpha=1-m
   for(let k=0;k<5;k++){
    const a=k*2.75+t*.47,x=cos(a)*1.59,y=sin(a)*.41
    c.save();c.rotate(-.39);dot(x,y,.091,'#0cba7e28');dot(x,y,.047,'#0ca16b');c.restore()
   }
   for(let [x,y,s] of [[-1.22,-.59,.09],[1.27,.53,.065],[1.43,-.91,.045],[-1.52,.29,.034]]){
    s*=1+.13*cos(t*3+y*8);c.fillStyle='#10af76';c.beginPath();c.moveTo(x,y-s)
    c.quadraticCurveTo(x,y,x+s,y);c.quadraticCurveTo(x,y,x,y+s);c.quadraticCurveTo(x,y,x-s,y);c.quadraticCurveTo(x,y,x,y-s);c.fill()
   }
  }
  if(m>0){
   c.globalAlpha=m*(1-collapse)
   let pts=neurons.map(([x,y,z],i)=>[x+.034*sin(i+t*3)+z*.055*cos(t*3),y+.033*cos(i+t*3)])
   for(const [a,b] of edges){
    let [x,y]=pts[a],[u,v]=pts[b],s=(t*1.7+a*.18)%1
    line(x,y,u,v,'#009b6469',.009)
    if(a%3===0)dot(x+(u-x)*s,y+(v-y)*s,.016,'#00c28a')
   }
   pts.forEach(([x,y],i)=>{let r=.025+.013*cos(t*6+i);dot(x,y,r*2.7,'#00cb8233');dot(x,y,r,'#008b59')})
  }
  c.globalAlpha=1
 }
 draw(start)
 const ro=new ResizeObserver(()=>{if(canvas.clientWidth&&reduced){last=0;draw(performance.now())}})
 ro.observe(canvas)
 return ()=>{ro.disconnect();cancelAnimationFrame(frame)}
}
export function splash(onDone){
 const root=document.getElementById('intro')
 let stop=globe(root.querySelector('canvas'),true)
 function end(){
  clearTimeout(timer);root.onclick=null;stop()
  root.hidden=true;root.classList.remove('play');root.inert=true
  document.getElementById('app').inert=false
  onDone?.()
 }
 root.inert=false;root.hidden=false;root.getBoundingClientRect();root.classList.add('play')
 document.getElementById('app').inert=true
 const timer=setTimeout(end,5360)
 root.onclick=end
}

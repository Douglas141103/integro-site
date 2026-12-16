import areas from './colonies.json' with {type:'json'}
// Atlas of Historical County Boundaries, Newberry Library. Generalized 1775-04-19
// county unions. The detached Maine district belongs to Massachusetts.
const labels=[
 ['Massachusetts',873,216,984,173,'Massachusetts','(atual Maine)'],
 ['New Hampshire',787,286,963,278,'New Hampshire'],
 ['Massachusetts',769,375,950,346,'Massachusetts'],
 ['Rhode Island',795,409,950,409,'Rhode Island'],
 ['Connecticut',749,423,950,469,'Connecticut'],
 ['New Jersey',678,500,950,531,'Nova Jersey'],
 ['Delaware',641,563,950,590,'Delaware'],
 ['Maryland',570,549,950,704,'Maryland'],
 ['New York',647,330,443,317,'Nova York'],
 ['Pennsylvania',554,468,386,427,'Pensilvânia'],
 ['Virginia',414,622,304,493,'Virgínia'],
 ['North Carolina',480,754,755,767,'Carolina do Norte'],
 ['South Carolina',409,842,702,847,'Carolina do Sul'],
 ['Georgia',360,915,590,938,'Geórgia']
]
export function colonyMap(p){
 const w=1220,h=1100,ink='#152428',rule='#4e6065'
 const canvas=document.createElement('canvas')
 canvas.width=w*2;canvas.height=h*2
 const c=canvas.getContext('2d');c.scale(2,2)
 c.fillStyle='#fff';c.fillRect(0,0,w,h)
 c.lineJoin='round';c.lineCap='round'
 const write=(s,x,y,size=26,bold=600,align='left',max=350)=>{
  c.font=bold+' '+size+'px Arial,sans-serif';c.textAlign=align;c.textBaseline='middle'
  c.fillStyle=ink;c.fillText(s,x,y,max)
 }
 const line=(x,y,a,b,l=1.8,color=rule)=>{
  c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=color;c.lineWidth=l;c.stroke()
 }
 write('As Treze Colônias britânicas',22,38,37,700,'left',840)
 write('1775',w-22,38,34,700,'right')
 line(22,73,w-22,73)
 const shapes={}
 for(const [name,rings] of Object.entries(areas)){
  const path=new Path2D()
  for(const ring of rings){
   path.moveTo(...ring[0]);for(const pt of ring.slice(1))path.lineTo(...pt)
   path.closePath()
  }
  shapes[name]=path
  c.strokeStyle=ink;c.lineWidth=3.6;c.stroke(path)
 }
 const names=new Set()
 for(const [name,x,y,tx,ty,caption,note] of labels){
  if(!c.isPointInPath(shapes[name],x*2,y*2))throw Error('colony position '+name)
  names.add(name)
  if(p.blank)continue
  const left=tx<x
  line(x,y,left?tx+10:tx-10,ty,1.7)
  c.beginPath();c.arc(x,y,3.7,0,2*Math.PI);c.fillStyle=ink;c.fill()
  write(caption,tx,ty,26,600,left?'right':'left',Math.min(310,left?tx-12:w-tx-10))
  if(note)write(note,tx,ty+31,23,400)
 }
 if(names.size!==13)throw Error('missing territory')
 write('Legenda',26,122,30,700)
 for(const [i,name] of ['Nova Inglaterra','Centro','Sul'].entries()){
  const y=161+i*67
  c.strokeStyle=ink;c.lineWidth=2.6;c.strokeRect(28,y,44,44)
  if(p.blank)line(89,y+43,300,y+43)
  else write(name,92,y+23,26,500)
 }
 write('N',545,126,25,700,'center')
 c.beginPath();c.moveTo(545,148);c.lineTo(527,206);c.lineTo(545,192);c.lineTo(563,206);c.closePath();c.fill()
 write('OCEANO ATLÂNTICO',956,930,23,500,'center')
 line(22,1030,w-22,1030)
 write('Fonte: Newberry Library · Atlas of Historical County Boundaries, 19 abr. 1775.',22,1052,20,500,'left',1170)
 write('Divisões coloniais simplificadas. Áreas em disputa aparecem sem sobreposição.',22,1080,20,400,'left',1170)
 const data=canvas.toDataURL('image/png').split(',')[1];canvas.width=0
 return {kind:'map',title:p.title,before:p.before,description:'Treze Colônias em 1775, com contornos para colorir e legenda de três grupos.',printMap:true,width:w,height:h,data}
}

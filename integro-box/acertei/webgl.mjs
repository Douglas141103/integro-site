import * as T from './vendor/three.mjs';
import {colors} from './rules.mjs';
export function scene(canvas,context){
 const renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:true});
 renderer.setClearColor(0,0);
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-4.75,4.75,4.75,-4.75,.1,65);
 camera.position.z=32;
 const box=new T.Group();scene.add(box);
 const hemi=new T.HemisphereLight(0xfffaff,0x8669fe,1.55);scene.add(hemi);
 for(const [x,y,z,c,p] of [[-4,7,4,0xfff2ed,2.05],[4,3,-3,0x9cfcff,2.2],[1,0,5,0xffeafa,.48]]){
  const light=new T.DirectionalLight(c,p);light.position.set(x,y,z);scene.add(light);
 }
 const mat=(color,extra={})=>new T.MeshPhongMaterial({color,specular:0xd5f6ff,shininess:64,...extra});
 const flat=(color,extra={})=>new T.MeshBasicMaterial({color,...extra});
 const mesh=(g,m,group,x=0,y=0,z=0)=>{
  const a=new T.Mesh(g,m);group.add(a);a.position.set(x,y,z);return a;
 };
 const capsule=(x,y,z,r=.08)=>new T.RoundedBoxGeometry(x,y,z,2,r);
 const base=mat(0x342173),neon=flat(0x4aefff),snow=flat(0xd3ffff),violet=flat(0xa768ff);
 mesh(capsule(6.28,.34,6.28,.14),base,box,0,-2.65);
 mesh(capsule(6.21,.06,6.21,.03),violet,box,0,-2.79);
 mesh(capsule(6.13,.08,6.13,.04),mat(0x594397,{shininess:25}),box,0,-2.49);
 const grid=flat(0xbfaaff,{transparent:true,opacity:.21,depthWrite:false});
 const glow=flat(0x42deff,{transparent:true,opacity:.26,depthWrite:false,blending:T.AdditiveBlending});
 for(const side of [-1,1]){
  for(const s of [-1,1]){
   const x=3.02*side,z=3.02*s;
   mesh(new T.BoxGeometry(.052,5.38,.052),neon,box,x,.18,z);
   mesh(new T.BoxGeometry(.115,5.40,.115),glow,box,x,.18,z);
   for(const y of [-2.42,2.83])mesh(new T.SphereGeometry(.086,12,8),snow,box,x,y,z);
  }
  for(const y of [-2.45,2.85]){
   mesh(new T.BoxGeometry(6.12,.066,.066),neon,box,0,y,side*3.02);
   mesh(new T.BoxGeometry(.066,.066,6.12),neon,box,side*3.02,y,0);
   mesh(new T.BoxGeometry(6.14,.14,.14),glow,box,0,y,side*3.02);
   mesh(new T.BoxGeometry(.14,.14,6.14),glow,box,side*3.02,y,0);
  }
 }
 for(let i=-2;i<=2;i++){
  mesh(new T.BoxGeometry(6,.006,.018),grid,box,0,-2.443,i);
  mesh(new T.BoxGeometry(.018,.006,6),grid,box,i,-2.443,0);
 }
 const glass=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;void main(){
    float d=min(min(v.x,1.-v.x),min(v.y,1.-v.y));
    float f=v.x-.43*v.y;
    float gleam=(1.-smoothstep(0.,.025,abs(f-.38)))+.4*(1.-smoothstep(0.,.1,abs(f-.24)));
    float a=.032+.185*exp(-d*45.)+.065*gleam;
    gl_FragColor=vec4(.45,.91,1.,a);
  }`
 });
 for(let a=0;a<4;a++){
  const p=mesh(new T.PlaneGeometry(6,5.30),glass,box,0,.20,0);
  p.rotation.y=a*Math.PI/2;p.translateZ(3.01);p.renderOrder=3;
 }
 const surf=document.createElement('canvas');surf.width=surf.height=96;
 const ctx=surf.getContext('2d'),grad=ctx.createRadialGradient(48,48,1,48,48,48);
 grad.addColorStop(0,'rgba(12,1,53,.93)');grad.addColorStop(.52,'rgba(15,2,44,.51)');grad.addColorStop(1,'rgba(12,1,40,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);
 const stamp=new T.CanvasTexture(surf),shade=new T.PlaneGeometry(1,1);
 const geometries=[new T.SphereGeometry(.5,32,24),capsule(.90,.90,.90,.108),new T.ConeGeometry(.74,1.03,4).toNonIndexed(),new T.OctahedronGeometry(.693)];
 geometries[2].computeVertexNormals();
 const palette=colors.map(c=>mat(c,{shininess:45}));
 const pieces=[],shadows=[];
 let width;
 function draw({items,yaw,pitch,extent,showBox}){
  camera.zoom=4.75/extent;camera.updateProjectionMatrix();
  const size=Math.min(1080,Math.max(120,Math.ceil(canvas.clientWidth*Math.min(2,devicePixelRatio))));
  if(size!==width){width=size;renderer.setSize(size,size,false)}
  box.rotation.set(pitch,yaw,0);box.visible=showBox;
  for(let j=0;j<Math.max(items.length,pieces.length);j++){
   if(!pieces[j]){
    pieces.push(mesh(geometries[0],palette[0],scene));
    const shadow=mesh(shade,flat(0xffffff,{map:stamp,transparent:true,depthWrite:false}),box);
    shadow.rotation.x=-Math.PI/2;shadow.renderOrder=1;shadows.push(shadow);
   }
   const a=pieces[j],b=shadows[j],item=items[j];
   a.visible=b.visible=!!item&&item.scale>.015;
   if(!a.visible)continue;
   const {p,type,color,point,scale}=item;
   a.geometry=geometries[type];a.material=palette[color];a.position.set(...point);
   a.scale.setScalar(scale);a.quaternion.set(...p.slice(3)).premultiply(box.quaternion);
   b.position.set(p[0],-2.431,p[2]);b.scale.setScalar(scale*1.65);
   b.material.opacity=Math.min(.85,.62/(p[1]**1.65+.1));
  }
  renderer.render(scene,camera);
 }
 return draw;
}

import * as T from 'three';
// All lighting patterns are anchored in world space so they stay put during camera turns.
export function water(scene,floor,objects,materials,geometries){
 const clock={value:0},tint={value:scene.fog.color};
 floor.onBeforeCompile=shader=>{
  shader.uniforms.tide=clock;
  shader.vertexShader='varying vec3 sand;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsand=position;');
  shader.fragmentShader='uniform float tide; varying vec3 sand;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=sand.xz*.45;
   p+=.72*sin(p.yx*1.4+tide*.85)+.3*cos(p*2.1-tide*.46);
   float wave=abs(sin(p.x+tide*.24)+cos(p.y-tide*.33)+.38*sin(2.*p.y+p.x));
   float light=1.-smoothstep(.01,.23,wave);
   diffuseColor.rgb*=vec3(.22,.44,.62)+vec3(.32,.58,.65)*light+.12*sin(p.x+p.y);
  `);
 };
 const dome=new T.SphereGeometry(510,32,18);
 const sky=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{tide:clock,tint},
  vertexShader:`varying vec3 viewDir;
  void main(){viewDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 viewDir;uniform float tide;uniform vec3 tint;
  void main(){
   vec3 v=normalize(viewDir);
   float y=smoothstep(-.38,.79,v.y),sun=max(0.,dot(v,normalize(vec3(.42,.78,-.5))));
   vec3 col=mix(tint*vec3(.21,.31,.54),tint*1.8+vec3(.025,.36,.56),y);
   float ray=(v.x+.35*v.y)/(1.52-v.y);
   float beams=pow(.5+.5*sin(69.*ray+tide*.23+2.*cos(16.*ray+tide*.34)),5.)+.48*pow(.5+.5*cos(123.*ray-tide*.28),10.);
   col+=vec3(.25,.84,1.)*beams*(.02+.23*sun)*smoothstep(-.28,.65,v.y);
   col+=pow(sun,42.)*vec3(1.8,2.,2.);
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 const shell=new T.Mesh(dome,sky);shell.renderOrder=-10;scene.add(shell);objects.push(shell);materials.add(sky);geometries.add(dome);
 const bubbles=new T.BufferGeometry(),points=[];
 for(let i=0;i<650;i++)points.push((Math.random()-.5)*110,Math.random()*84-42,(Math.random()-.5)*110);
 bubbles.setAttribute('position',new T.Float32BufferAttribute(points,3));
 const glow=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tide:clock},vertexShader:`
  uniform float tide; varying float strength;
  void main(){vec3 p=position;p.y=mod(p.y+42.+tide*(.43+fract(p.x)),84.)-42.;p.x+=sin(p.z+tide*.47)*.46;
  vec4 eye=modelViewMatrix*vec4(p,1.);strength=.53*(1.-smoothstep(15.,55.,length(p)))*smoothstep(0.,4.,-eye.z);
  gl_PointSize=clamp(92./max(1.,-eye.z),1.,11.);gl_Position=projectionMatrix*eye;}`,
  fragmentShader:`varying float strength;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(.73,1.,1.,strength*(1.-smoothstep(.33,.5,r))*(.25+smoothstep(.24,.37,r)));}`});
 const dust=new T.Points(bubbles,glow);scene.add(dust);objects.push(dust);materials.add(glow);geometries.add(bubbles);
 return (t,pos)=>{clock.value=t;shell.position.copy(pos);dust.position.copy(pos);};
}
// Branches, rock outcrops and tube sponges in three instanced draws.
export function garden(scene,batch,sphere,geometries,materials,rand){
 const stems=[],banks=[],tubes=[];
 const geo=new T.CylinderGeometry(.58,1,1,7),tube=new T.CylinderGeometry(1,.64,1,10,1,true);
 geometries.add(geo);geometries.add(tube);
 function fan(x,y,z,a,h,n,color){
  const dx=Math.sin(a)*h,dy=Math.cos(a)*h;
  stems.push({x:x+dx/2,y:y+dy/2,z,sx:h*.15,sy:h*1.22,sz:h*.14,rz:-a,color});
  if(n>0)for(const dir of [-1,1])fan(x+dx,y+dy,z+(rand()-.5)*h*.38,a+dir*(.3+rand()*.5),h*(.59+rand()*.24),n-1,color);
 }
 for(let i=0;i<64;i++){
  const a=i*Math.PI/63,x=-575+Math.cos(a)*20,y=4+Math.sin(a)*25;
  fan(x,y,-330,rand()*1.6-.8,1.8+rand()*1.8,3,[0xff255e,0xf085dd,0xff6741,0xf54d91][i%4]);
  banks.push({x,y:y+rand()*4-2,z:-330,sx:1.9,sy:1.2,sz:1.75,color:i%2?0xef4279:0xac57df});
 }
 for(let i=0;i<88;i++){
  const x=i<2?[-597,-572][i]:-600+(rand()-.5)*530,z=i<2?[-326,-311][i]:-300+(rand()-.5)*530;
  const h=i<2?13:3+rand()*17;
  banks.push({x,y:0,z,sx:10,sy:h,sz:8,color:0x206889},{x:x-4,y:1,z:z+3,sx:9,sy:h*.71,sz:6,color:0x327f92});
  for(let j=0;j<3;j++)fan(x-4+j*4,h*.79,z+rand()*3,(j-1)*.5,2+rand()*2,3,[0xfa3f6b,0xff8853,0xb85af3][j]);
  for(let j=0;j<7;j++){const a=rand()*6;tubes.push({x:x+2*Math.cos(a),y:h*.85+1.2,z:z+4+Math.sin(a),sx:.68,sz:.68,sy:2.7+rand()*2.5,rz:Math.cos(a)*.35,color:j%2?0xffca3e:0xff6740});}
 }
 for(const [g,list] of [[sphere,banks],[geo,stems],[tube,tubes]]){
  const mat=new T.MeshPhongMaterial({side:g===tube?T.DoubleSide:T.FrontSide,shininess:12,specular:0x163948});materials.add(mat);
  const mesh=batch(g,mat,list);list.forEach((a,i)=>mesh.setColorAt(i,new T.Color(a.color)));
 }
}

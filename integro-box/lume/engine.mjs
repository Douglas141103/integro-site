// World coordinates are cell centers. The serpent replays the actual trail, including reversals.
export const dirs=[[1,0],[0,1],[-1,0],[0,-1]];
export const key=(x,y)=>x+','+y;
export const perWorld=6, count=60;
export const worldOf=n=>Math.floor((n-1)/perWorld);
export function restore(data){
  const defaults={unlocked:1,chosen:1,times:{},sound:true};
  if(!data||typeof data.times!=='object'||!data.times)return defaults;
  const times={};
  for(let n=1;n<=count;n++)if(Number.isFinite(data.times[n])&&data.times[n]>0)times[n]=data.times[n];
  const cleared=Math.max(0,...Object.keys(times).map(Number));
  const unlocked=Math.min(count,Math.max(1,cleared+1,Number.isInteger(data.unlocked)?data.unlocked:1));
  const saved=Number.isInteger(data.chosen)&&data.chosen>0&&data.chosen<=unlocked?data.chosen:unlocked;
  const chosen=data.unlocked===18&&saved===18&&times[18]?19:saved;
  return {times,chosen,unlocked,sound:data.sound!==false};
}
export function random(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
export function maze(level){
  const rand=random(31917+level*5069);
  const path=[],cells=new Map(),turns=[];
  function add(x,y,kind='gem'){
    const p={x,y,index:path.length,kind};
    path.push(p);cells.set(key(x,y),p);
  }
  add(0,0,'start');
  function line(x,y){
    let p=path.at(-1);
    const dx=Math.sign(x-p.x),dy=Math.sign(y-p.y);
    while(p.x!==x||p.y!==y){add(p.x+dx,p.y+dy);p=path.at(-1)}
  }
  if(level===1){
    for(const [x,y] of [[5,0],[5,3],[-2,3],[-2,6],[2,6],[2,9],[6,9],[6,13],[-1,13],[-1,16],[4,16]])line(x,y);
  }else{
    // A self-avoiding walk on a coarse lattice keeps parallel lanes separated.
    const extra=Math.max(0,level-18),world=worldOf(level);
    const target=extra?48+Math.floor(extra*.86)+(level%6===0?6:0):12+level*2;
    const width=extra?[6,8,5,7,8,6,9][world-3]:6;
    const left=1-Math.floor(width/2),right=left+width-1;
    const seen=new Set(['0,0','1,0']),walk=[[0,0],[1,0]];
    let best=walk.slice(),budget=6000;
    function grow(x,y,last){
      if(walk.length>best.length)best=walk.slice();
      if(best.length>=target||--budget<0)return;
      const options=dirs.map(([dx,dy],d)=>({a:x+dx,b:y+dy,d,weight:rand()+.43*(last===d)+.14*(dy===-1)})).sort((a,b)=>a.weight-b.weight);
      for(const {a,b,d} of options){
        if(b<0||a<left||a>right||seen.has(key(a,b)))continue;
        walk.push([a,b]);seen.add(key(a,b));grow(a,b,d);
        seen.delete(key(a,b));walk.pop();
        if(best.length>=target||budget<=0)break;
      }
    }
    grow(1,0,0);
    const xs={0:0,1:5},ys=[0];
    const columns=[];
    for(let i=-1;i>=left;i--)columns.push(i);
    for(let i=2;i<=right;i++)columns.push(i);
    for(const i of columns)xs[i]=xs[i-Math.sign(i)]+Math.sign(i)*(2+Math.floor(rand()*3));
    for(const [x,y] of best){
      if(ys[y]==null)ys[y]=ys[y-1]+2+Math.floor(rand()*3);
      line(xs[x],ys[y]);
    }
  }
  for(let i=1;i<path.length-1;i++){
    const a=path[i-1],p=path[i],b=path[i+1];
    if(a.x!==b.x&&a.y!==b.y)turns.push(i);
  }
  path.at(-1).kind='exit';
  for(const frac of [.23,.51,.79])path[Math.floor(path.length*frac)].kind='star';
  if(level>=2)for(const frac of (level>42?[.16,.39,.61,.85]:level>18?[.18,.46,.74]:level>=7?[.33,.67]:[.36]))path[Math.floor(path.length*frac)].kind='ice';
  if(level>=3)for(const i of turns){
    const p=path[i],b=path[i+1],dx=p.x-b.x,dy=p.y-b.y;
    if(i<8||rand()>Math.min(.84,.24+level*.023))continue;
    const free=(x,y)=>!cells.has(key(x,y));
    if([1,2].every(n=>[0,-1,1].every(s=>free(p.x+n*dx+s*dy,p.y+n*dy-s*dx)))&&free(p.x+3*dx,p.y+3*dy)){
      for(const n of [1,2]){
        const x=p.x+n*dx,y=p.y+n*dy;
        cells.set(key(x,y),{x,y,index:-1,kind:n===2?'thorn':'empty'});
      }
    }
  }
  return {path,cells,turns};
}
export function point(list,d){
  const i=Math.max(0,Math.min(list.length-1,Math.floor(d))),a=list[i],b=list[i+1]||a,t=Math.max(0,d-i);
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
}
export class Round{
  constructor(level,practice=false,event=()=>{}){
    Object.assign(this,maze(level),{level,practice,event,time:0,head:-5,at:0,dir:-1,queue:[],
      started:false,done:'',ice:0,stars:0,gems:0,progress:0,visited:new Set([0])});
    this.trail=[this.path[0]];
    this.target=this.path.length-2;
    this.speed=16+Math.min(level,18)*.36+Math.max(0,level-18)*.07;
    this.chase=2.5+Math.min(level,18)*.208+Math.max(0,level-18)*.019;
  }
  get hero(){return point(this.trail,this.at)}
  get gap(){return this.at-this.head}
  neighbor(d){
    const p=this.trail.at(-1),v=dirs[d];
    return v&&this.cells.get(key(p.x+v[0],p.y+v[1]));
  }
  input(d){
    if(this.done||!dirs[d])return;
    if(this.dir>=0){
      // Accept early turns in order, disregarding duplicate swipes.
      if((this.queue.at(-1)??this.dir)!==d&&this.queue.length<3)this.queue.push(d);
      return
    }
    if(!this.neighbor(d))return;
    this.started=true;this.dir=d;this.trail.push(this.neighbor(d));
    this.event('dash',this.hero);
  }
  finish(why){this.done=why;this.event(why,this.hero)}
  tick(dt){
    if(!this.started||this.done)return;
    while(dt>0&&!this.done){
      const step=Math.min(dt,1/120);dt-=step;this.time+=step;
      if(this.ice>0)this.ice=Math.max(0,this.ice-step);
      else if(!this.practice)this.head+=step*(this.chase+Math.max(0,this.gap-8)*1.05);
      if(this.dir>=0){
        this.at+=this.speed*step;
        if(this.at>=this.trail.length-1){
          const p=this.trail.at(-1);
          this.progress=Math.max(this.progress,p.index);
          if(p.kind==='thorn'){this.finish('thorn');break}
          if(p.kind==='exit'){this.at=this.trail.length-1;this.finish('win');break}
          if(p.index>0&&!this.visited.has(p.index)){
            this.visited.add(p.index);this.gems++;
            if(p.kind==='star')this.stars++;
            if(p.kind==='ice')this.ice=2.4;
            this.event(p.kind,p);
          }
          const to=this.neighbor(this.dir);
          if(to)this.trail.push(to);
          else{
            this.at=this.trail.length-1;this.dir=-1;this.event('stop',p);
            while(this.queue.length){
              const d=this.queue.shift();
              if(this.neighbor(d)){this.input(d);break}
            }
          }
        }
      }
      if(!this.practice&&this.head>=0){
        const p=this.hero;
        for(let d=this.head;d>=Math.max(0,this.head-13);d-=.35){
          const q=point(this.trail,d);
          if(Math.hypot(p.x-q.x,p.y-q.y)<.65){this.finish('caught');break}
        }
      }
    }
  }
}

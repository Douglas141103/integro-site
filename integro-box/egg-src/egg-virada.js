// World IDs 23 and 24 remain reserved for collections earned before the 2027 edition.
// The avenue occupies unused space between the old bonus courses and Egypt.
export const START_LINE = Object.freeze({x:0,z:8,y:0,vy:0});
export const VIRADA = Object.freeze({
  world:26, gate:{x:-4.05,z:-5}, entry:{x:0,z:-1919}, exit:{x:0,z:-1912},
  surface:{x:-4.9,z:5.7}, nest:{x:0,z:-2008}, end:-2017, half:6.2
});
export const VIRADA_WORLD = {name:'Feliz 2027',short:'Virada',creature:'Pavão da Virada',
  value:2027,color:0x08cbbd,ground:0x102353,path:0x215481,sky:0x131b52,kind:'peacock',bonus:true};
export const STARS = [0,-2.8,1.8,3,-1.8,-3,0].map((x,i)=>({x,z:-1928-11*i}));
export const inVirada = p=>p?.z < -1890 && p.z > -2090;
export const activeWorld = i=>i!==23 && i!==24;
export function constrainVirada(p,r=.4) {
  const x=VIRADA.half-r;
  p.x=Math.min(x,Math.max(-x,p.x));
  p.z=Math.min(VIRADA.exit.z+1,Math.max(VIRADA.end+r,p.z));
  return p;
}
function dist(p,q){return Math.hypot(p.x-q.x,p.z-q.z);}
export const viradaMethods={
  inVirada(){return inVirada(this.player);},
  viradaGoal(){
    if(this.carrying===VIRADA.world)return VIRADA.exit;
    if(this.droppedEgg?.world===VIRADA.world && inVirada(this.droppedEgg))return this.droppedEgg;
    return STARS.find((_,i)=>!(this.starMask & (1<<i))) || VIRADA.nest;
  },
  viradaAction(){
    if(this.mode!=='run'||this.raceMode||this.jetFlight||this.elevatorRide||this.falling||this.emerging||this.player.y>.35)return null;
    if(!this.inVirada()){
      if(this.carrying===null && (dist(this.player,VIRADA.gate)<2.85||dist(this.player,START_LINE)<1.8&&!this.nearestTreadmill()))return {type:'viradaEnter',label:'Feliz 2027'};
      return null;
    }
    if(this.player.z>=VIRADA.exit.z-2)return {type:'viradaExit',label:this.carrying!==null?'Sair com o ovo':'Voltar à base'};
    if(this.carrying===null && this.viradaStars<STARS.length && dist(this.player,VIRADA.nest)<3.4)
      return {type:'walk',label:'Procure as estrelas que faltam'};
    return null;
  },
  useViradaDoor(){
    const action=this.viradaAction();
    if(!action)return false;
    const entering=action.type==='viradaEnter';
    this.clearPush();this.endEggPower();this.endSkates();this.jumpBuffer=0;
    this.iceVelocity={x:0,z:0};this.energy=this.maxEnergy();
    if(this.droppedEgg && inVirada(this.droppedEgg))this.clearDroppedEgg();
    this.starMask=0;this.viradaStars=0;
    Object.assign(this.player,entering?VIRADA.entry:VIRADA.surface,{y:0,vy:0});
    Object.assign(this.guardians[VIRADA.world],{x:0,z:VIRADA.nest.z-3.4,y:0,state:'idle',grace:0});
    if(entering){
      this.save.visited[VIRADA.world]=true;
      this.emit(action.type,'Corra pelas 7 estrelas para abrir o ninho.');
    }else this.emit(action.type,this.carrying===VIRADA.world?'Ovo da Virada a salvo! Guarde-o no curral.':'Você voltou à base.');
    return action.type;
  },
  updateVirada(dt){
    if(!this.inVirada()||this.raceMode)return;
    const p=this.player,guard=this.guardians[VIRADA.world];
    if(this.carrying===VIRADA.world){
      if(p.z>=VIRADA.exit.z-2 && p.y<=.35){this.useViradaDoor();return;}
      guard.grace=Math.max(0,guard.grace-dt);
      if(guard.grace>0)return;
      const d=dist(p,guard),speed=Math.min(16,Math.max(9.25,this.speed()*.94/this.movementDivisor()))*(this.effect('frost')?.5:1);
      const step=Math.min(1,dt*speed/Math.max(.001,d));
      guard.x+=(p.x-guard.x)*step;guard.z+=(p.z-guard.z)*step;
      if(dist(p,guard)<.95 && p.y<.72)this.catchEgg(VIRADA.world);
      return;
    }
    if(guard.state!=='idle'){
      const k=Math.min(1,dt*4);guard.x*=1-k;guard.z+=(VIRADA.nest.z-3.4-guard.z)*k;
      if(Math.abs(guard.z-VIRADA.nest.z+3.4)<.1)guard.state='idle';
    }
    for(let i=0;i<STARS.length;i++){
      if(!(this.starMask & (1<<i)) && dist(p,STARS[i])<1.65 && p.y<2.8){
        this.starMask|=1<<i;this.viradaStars++;
        this.emit('viradaStar',this.viradaStars===STARS.length?'Ninho aberto! Escolha o Ovo da Virada.':'',i);
      }
    }
  }
};

export const packs=['Aquecimento','Chuva de cubos','Joias do espaço','Tudo misturado','De olho na cor','Caça às formas','Caixa cheia','Chute de mestre'];
export const shapes=['bolas','cubos','pirâmides','cristais'];
export const colors=['#ff2876','#158bff','#ffb611','#22eaba','#ae57ff'];
export const names=['rosas','azuis','amarelas','verdes','roxas'];
export const target=(r,item)=>r.mode==='all'||item[r.mode]==r.pick;
export const question=r=>{
 if(r.mode==='color')return 'Quantas peças '+names[r.pick]+'?';
 const type=r.mode==='type'?r.pick:r.items.every(it=>it.type===r.items[0].type)?r.items[0].type:-1;
 return type<0?'Quantas peças há na caixa?':(type%2?'Quantos ':'Quantas ')+shapes[type]+'?';
};
export function grade(answer,guess){
 const diff=Math.abs(answer-guess);
 const stars=!diff?3:diff<=Math.max(1,Math.round(answer*.1))?2:diff<=Math.max(2,Math.round(answer*.25))?1:0;
 return {diff,stars,exact:diff===0};
}
export const answer=r=>r.items.filter(it=>target(r,it)).length;
export function readRound(r){
 const raw=atob(r.data),n=r.items.length;
 return (index,seconds)=>{
  const t=Math.max(0,Math.min(r.frames-1,seconds*24)),frame=Math.floor(t),frac=t-frame;
  const a=7*(frame*n+index),b=frame+1<r.frames?a+n*7:a;
  const p=[];
  for(let j=0;j<7;j++){
   const v=raw.charCodeAt(a+j)*(1-frac)+raw.charCodeAt(b+j)*frac;
   p.push(j===1?v/12:j<3?v/42-3:v/127-1);
  }
  const length=Math.hypot(...p.slice(3))||1;
  for(let j=3;j<7;j++)p[j]/=length;
  return p;
 };
}

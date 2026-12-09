const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const quantize=value=>Math.round(value*1023);
const maxStrokes=96, maxPoints=4096;
const validCoordinate=n=>Number.isFinite(n)&&n>=0&&n<=1;
const usableStyle=a=>['#183f36','#111111','#c43f3f','#245edb','#14814d','#e69b16','#873ab8','#ffffff'].includes(a.color)&&[2,4,8,16].includes(a.width);

export function validTidyInk(a){
 if(!a||a.type!=='tidy-ink'||!usableStyle(a)||!Array.isArray(a.strokes)||!a.strokes.length||a.strokes.length>maxStrokes)return false;
 let total=0;
 for(const stroke of a.strokes){
  if(!Array.isArray(stroke)||!stroke.length||(total+=stroke.length)>maxPoints)return false;
  for(const point of stroke)if(!Array.isArray(point)||point.length!==2||!validCoordinate(point[0])||!validCoordinate(point[1]))return false;
 }
 return true;
}
export function normalizeTidyInk(a){
 return {type:'tidy-ink',color:a.color,width:a.width,strokes:a.strokes.map(stroke=>stroke.map(([x,y])=>[quantize(x)/1023,quantize(y)/1023]))};
}

// Six printable ASCII bits per character. Four thousand points fit in a single
// RTC message, even on transports whose 16 KiB limit counts UTF-8 bytes.
export function toWireAction(a){
 if(a.type!=='tidy-ink')return a;
 let buffer=0,bits=0,ink='';
 const lengths=[];
 for(const stroke of a.strokes){
  lengths.push(stroke.length);
  for(const point of stroke)for(const coordinate of point){
   buffer=(buffer<<10)|quantize(coordinate);bits+=10;
   while(bits>=6){bits-=6;ink+=alphabet[(buffer>>bits)&63];}
   buffer&=(1<<bits)-1;
  }
 }
 if(bits)ink+=alphabet[buffer<<(6-bits)];
 return {type:'tidy-ink',color:a.color,width:a.width,lengths,ink};
}
export function fromWireAction(a){
 if(a?.type!=='tidy-ink')return a;
 if(!usableStyle(a)||!Array.isArray(a.lengths)||!a.lengths.length||a.lengths.length>maxStrokes||typeof a.ink!=='string')return null;
 let total=0;
 for(const length of a.lengths)if(!Number.isInteger(length)||length<1||(total+=length)>maxPoints)return null;
 if(a.ink.length!==Math.ceil(total*20/6)||!/^[A-Za-z0-9_-]+$/.test(a.ink))return null;
 let index=0,buffer=0,bits=0;
 function coordinate(){
  while(bits<10){buffer=(buffer<<6)|alphabet.indexOf(a.ink[index++]);bits+=6;}
  bits-=10;const value=buffer>>bits;buffer&=(1<<bits)-1;
  return value/1023;
 }
 const strokes=a.lengths.map(length=>Array.from({length},()=>[coordinate(),coordinate()]));
 if(buffer!==0)return null;
 return {type:'tidy-ink',color:a.color,width:a.width,strokes};
}

export function paintTidyInk(ctx,a,width,height){
 ctx.lineWidth=a.width;
 ctx.beginPath();
 for(const points of a.strokes){
  const [x,y]=points[0];ctx.moveTo(x*width,y*height);
  for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0]*width,points[i][1]*height);
  if(points.length===1)ctx.lineTo(x*width+.1,y*height);
 }
 ctx.stroke();
}
export function boardPointCount(action){
 if(action.type==='text'&&action.card)return action.card.title.length+action.card.lead.length+action.card.answer.length+action.card.steps.reduce((sum,s)=>sum+s.length,0);
 if(action.type==='draw')return action.points.length;
 if(action.type==='tidy-ink')return action.strokes.reduce((sum,stroke)=>sum+stroke.length,0);
 return 0;
}

// Legacy draw messages hold 64 points. Repeat the previous endpoint so a long
// stroke remains continuous, but keep boundaries between distinct pen strokes.
export function legacySlots(action){
 if(action.type==='tidy-ink')return action.strokes.reduce((n,p)=>n+Math.max(1,Math.ceil((p.length-1)/63)),0);
 return ['draw','math','text'].includes(action.type)?1:0;
}
export function* legacyItems(event){
 const a=event.action;
 if(a.type!=='tidy-ink'){yield event;return;}
 for(const stroke of a.strokes){
  let start=0;
  while(start<stroke.length){
   const end=Math.min(start+64,stroke.length);
   const points=stroke.slice(start,end).map(p=>p.map(n=>Math.round(n*10000)/10000));
   yield {...event,action:{type:'draw',stroke:event.id,color:a.color,width:a.width,points}};
   if(end===stroke.length)break;
   start=end-1;
  }
 }
}

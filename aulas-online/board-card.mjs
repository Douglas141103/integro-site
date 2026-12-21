export const cardLabels={equation:'Equação passo a passo',summary:'Resumo do assunto',question:'Questão comentada',expression:'Equação'};
export const cardScales=[.5,.75,1,1.25,1.5,1.75,2];
const short=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
export function validCard(c){
  if(!c||!Object.hasOwn(cardLabels,c.kind)||!short(c.title,84)||!short(c.lead,240)||!Array.isArray(c.steps)||
    c.steps.length>6||c.steps.some(s=>!short(s,200)))return false;
  return c.kind==='expression' ? c.steps.length===0&&c.answer==='' : c.steps.length>0&&short(c.answer,240);
}
export function cleanCard({kind,title,lead,steps,answer}){return {kind,title,lead,steps:[...steps],answer};}
export function cardParagraphs(c){
  const rows=[{style:'title',text:c.title},{style:'lead',text:c.lead}];
  c.steps.forEach((s,i)=>rows.push({style:'body',text:(c.kind==='summary'?'• ':(i+1)+'. ')+s}));
  if(c.answer)rows.push({style:'answer',text:(c.kind==='summary'?'Exemplo: ':'Resposta: ')+c.answer});
  return rows;
}
function wrap(ctx,text,width){
  const lines=[];let line='';
  for(const word of text.replace(/\s+/gu,' ').trim().split(' ')){
    const next=line?line+' '+word:word;
    if(ctx.measureText(next).width<=width){line=next;continue;}
    if(line)lines.push(line);
    line='';
    for(const ch of word){
      if(line&&ctx.measureText(line+ch).width>width){lines.push(line);line='';}
      line+=ch;
    }
  }
  if(line)lines.push(line);
  return lines;
}
// Cache text wrapping across pen events. Coordinates remain relative to the shared page.
const layoutCache=new WeakMap();
export function drawCard(ctx,action,w,h){
  const c=action.card,margin=10,scale=action.cardScale??1,pad=Math.round(18*scale);
  const baseWidth=c.kind==='expression'?Math.max(w*.55,Math.min(w*.9,c.lead.length*16+36)):w*.9;
  const width=Math.min(w-margin*2,baseWidth*scale);
  ctx.save();
  let layout=layoutCache.get(c);
  if(!layout||layout.w!==w||layout.h!==h||layout.scale!==scale){
    let size=Math.round(26*scale),rows,total;
    do{
      rows=[];total=pad;
      for(const row of cardParagraphs(c)){
        const fontSize=size+(row.style==='title'?Math.round(3*scale):0);
        const font=(row.style==='title'||row.style==='answer'?'650 ':'400 ')+fontSize+'px system-ui';
        ctx.font=font;
        const lines=wrap(ctx,row.text,width-pad*2);
        const gap=Math.round((row.style==='title'?10:6)*scale),lh=Math.ceil(fontSize*1.22);
        rows.push({font,lines,lh,y:total,style:row.style});total+=lines.length*lh+gap;
      }
      total+=pad-6;
      if(total<=h-2*margin)break;
      size--;
    }while(size>=9);
    layout={w,h,scale,rows,total};layoutCache.set(c,layout);
  }
  const x=Math.max(margin,Math.min(w-width-margin,action.position[0]*w-(action.centered?width/2:0)));
  const y=Math.max(margin,Math.min(h-layout.total-margin,action.position[1]*h-(action.centered?layout.total/2:0)));
  ctx.fillStyle='#f4f8f5';ctx.fillRect(x,y,width,layout.total);
  ctx.strokeStyle='#a5b9aa';ctx.lineWidth=1.5;ctx.strokeRect(x,y,width,layout.total);
  ctx.fillStyle=action.color;ctx.fillRect(x,y,5,layout.total);
  ctx.textBaseline='top';ctx.textAlign='left';
  for(const row of layout.rows){
    ctx.font=row.font;ctx.fillStyle=row.style==='title'?'#174734':'#182e25';
    row.lines.forEach((line,i)=>ctx.fillText(line,x+pad,y+row.y+i*row.lh));
  }
  ctx.restore();
  return {x:x/w,y:y/h,w:width/w,h:layout.total/h};
}
export async function requestBoardCard(db,room,{kind,prompt,image,signal}){
  if(room.closed||!room.self.isTeacher)throw Error('Entre na aula como professor para usar a IA.');
  const {lesson_id,member_id,client_id}=room.context;
  const {data,error}=await db.functions.invoke('online-ink-recognize?task=board-card',{
    body:{kind,prompt,...(image?{image}:{}),lesson_id,member_id,client_id,request_id:crypto.randomUUID()},signal
  });
  if(error){
    let detail;
    try{detail=await error.context.clone().json();}catch{}
    throw Error((detail?.error||'Não foi possível consultar a IA.')+(detail?.retryAfterSeconds?' Tente em '+detail.retryAfterSeconds+' s.':''));
  }
  if(!validCard(data)||data.kind!==kind)throw Error('A resposta ficou incompleta. Gere novamente.');
  return cleanCard(data);
}

// Keep typed annotations legible even when the teacher taps a page corner.
const textLayouts = new WeakMap();
export function drawBoardText(ctx, action, w, h) {
  const pad = 8, available = w - 2*pad;
  let layout = textLayouts.get(action);
  ctx.save();
  if (!layout || layout.w !== w || layout.h !== h) {
    let size = ({2:24,4:32,8:48,16:64}[action.width] || 24);
    for (;;) {
      ctx.font = size+'px system-ui';
      const lines = wrap(ctx, action.text, available), step = Math.ceil(size*1.25);
      if (lines.length*step <= h-2*pad || size <= 12) {
        const width = Math.max(...lines.map(line => ctx.measureText(line).width));
        layout = {w,h,lines,step,size,width};
        textLayouts.set(action,layout);
        break;
      }
      size -= 2;
    }
  }
  const {lines,step,size,width} = layout;
  const x = Math.max(pad,Math.min(action.position[0]*w, w-width-pad));
  const y = Math.max(pad+size,Math.min(action.position[1]*h,h-pad-lines.length*step+size));
  ctx.font = size+'px system-ui';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  lines.forEach((line,i)=>ctx.fillText(line,x,y+i*step));
  ctx.restore();
}

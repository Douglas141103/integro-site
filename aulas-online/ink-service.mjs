import {normalizeNearby} from './ink-neighborhood.mjs?v=20261209-context1';

// Each reading refers to the input pen strokes, even when the replacement uses
// a different number of paths (for example the dot and the base of an i).
export function validatedReadings(value, count, reserved = []) {
 if (!Array.isArray(value) || value.length > count) return [];
 const occupied = new Set(reserved);
 const result = [];
 for (const item of value) {
  if (typeof item?.text !== 'string') continue;
  const text = item.text.normalize('NFC');
  if (!/^(?:[0-9]{1,32}|[A-Za-zÀ-ÖØ-öø-ÿ]{1,48})$/u.test(text)) continue;
  const indices = item.strokeIndices;
  if (!Array.isArray(indices) || !indices.length || indices.length > count ||
      indices.some(i => !Number.isInteger(i) || i < 0 || i >= count || occupied.has(i)) ||
      new Set(indices).size !== indices.length) continue;
  for (const i of indices) occupied.add(i);
  result.push({text, strokeIndices: [...indices].sort((a,b) => a-b)});
 }
 return result;
}

export const calligraphyWord=value=>typeof value==='string'&&/^[A-Za-zÀÁÂÃÇÉÊÍÓÔÕÚÜàáâãçéêíóôõúü]{1,32}$/u.test(value.normalize('NFC'));
// Keep an explicit veto even if the same response also contains a label for it.
export function visualFeedback(data,count){
 const valid=i=>Number.isInteger(i)&&i>=0&&i<count;
 const keep=Array.isArray(data?.keepStrokeIndices)?data.keepStrokeIndices:[];
 const veto=new Set(keep.filter(valid));
 const validGroup=g=>Array.isArray(g?.strokeIndices)&&g.strokeIndices.length>0&&
  g.strokeIndices.length<=count&&g.strokeIndices.every(valid)&&new Set(g.strokeIndices).size===g.strokeIndices.length;
 const bounded=items=>Array.isArray(items)&&items.length<=count?items:[];
 if(data?.kind==='uncertain'||data?.kind==='shape')return {characters:[],cursiveGroups:[],keepStrokeIndices:[...veto]};
 const groups=bounded(data?.cursiveGroups).filter(validGroup);
 const owners=new Map();
 for(const g of groups)for(const i of g.strokeIndices)owners.set(i,(owners.get(i)||0)+1);
 const cursiveGroups=groups.filter(g=>g.strokeIndices.every(i=>owners.get(i)===1))
  .map(g=>({strokeIndices:[...g.strokeIndices].sort((a,b)=>a-b),
   ...(calligraphyWord(g.reading)&&!g.strokeIndices.some(i=>veto.has(i))?{reading:g.reading.normalize('NFC')}:{})}));
 const singles=bounded(data?.characters).filter(g=>validGroup(g)&&typeof g.text==='string'&&
  [...g.text.normalize('NFC')].length===1);
 const claims=new Map();
 for(const g of singles)for(const i of g.strokeIndices)claims.set(i,(claims.get(i)||0)+1);
 for(const g of singles)if(g.strokeIndices.some(i=>claims.get(i)>1))
  for(const i of g.strokeIndices)veto.add(i);
 for(const [i,n] of owners)if(n>1)veto.add(i);
 const characters=validatedReadings(singles,count,[...veto,...owners.keys()]);
 return {characters,cursiveGroups,keepStrokeIndices:[...veto]};
}

// Only the current pen strokes are sent. Keep the board coordinates locally for painting.
export function prepareInkStrokes(strokes) {
 if (!Array.isArray(strokes) || !strokes.length || strokes.length > 96) throw Error('Selecione um trecho menor da escrita.');
 let left=Infinity, top=Infinity, right=-Infinity, bottom=-Infinity, total=0;
 for (const stroke of strokes) {
  if (!Array.isArray(stroke) || !stroke.length || (total+=stroke.length)>4096) throw Error('O trecho ultrapassa o limite de pontos.');
  for (const p of stroke) {
   if (!Array.isArray(p) || p.length!==2 || !p.every(Number.isFinite)) throw Error('Traço inválido.');
   left=Math.min(left,p[0]); right=Math.max(right,p[0]);
   top=Math.min(top,p[1]); bottom=Math.max(bottom,p[1]);
  }
 }
 const span=Math.max(1,right-left,bottom-top);
 return strokes.map(stroke=>stroke.map(([x,y])=>[Math.round((x-left)/span*1000),Math.round((y-top)/span*1000)]));
}

export async function recognizeRoomInk(db,room,{strokes,signal,mode,contextStrokes}) {
 if (room.closed || !room.self.isTeacher) throw Error('O reconhecimento da sala está disponível ao professor durante a aula.');
 signal?.throwIfAborted();
 const {lesson_id,member_id,client_id}=room.context;
 const nearby=mode==='visual-ink'&&contextStrokes?.length?normalizeNearby(strokes,contextStrokes):[];
 const {data,error}=await db.functions.invoke('online-ink-recognize',{
  body:{lesson_id,member_id,client_id,request_id:crypto.randomUUID(),strokes:prepareInkStrokes(strokes),...(nearby.length?{contextStrokes:nearby}:{}),
   ...(mode==='handwriting'||mode==='visual-ink'?{mode}:{})},signal
 });
 signal?.throwIfAborted();
 if (error) {
  const status=error.context?.status;
  let detail;
  try{detail=await error.context.clone().json();}catch{}
  const message=typeof detail?.error==='string'&&detail.error.length<=200?detail.error:null;
  if(status===429){
   const retryAfterSeconds=Math.min(86400,Math.max(1,Number(detail?.retryAfterSeconds)||60));
   throw Object.assign(Error(message||'O serviço de IA está ocupado.'),{retryAfterSeconds});
  }
  if (status===403 || status===401) throw Error(message||'Sua sessão precisa estar conectada como professor.');
  throw Error(message||'O serviço de reconhecimento está indisponível.');
 }
 if (!data || !['ink','fraction','shape','uncertain'].includes(data.kind)) throw Error('O serviço não conseguiu verificar os traços.');
 const result={kind:data.kind,shape:data.shape??null,barIndex:data.barIndex??null};
 const index=n=>Number.isInteger(n)&&n>=0&&n<strokes.length;
 if(Array.isArray(data.barIndices)&&data.barIndices.length<=strokes.length&&data.barIndices.every(index)){
  result.barIndices=[...new Set(data.barIndices)];
 }
 if(Array.isArray(data.plusPairs)&&data.plusPairs.length<=strokes.length/2&&
    data.plusPairs.every(pair=>Array.isArray(pair)&&pair.length===2&&pair[0]!==pair[1]&&pair.every(index))){
  result.plusPairs=data.plusPairs;
 }
 if(mode==='handwriting')result.characters=validatedReadings(data.characters,strokes.length);
 if(mode==='visual-ink')Object.assign(result,visualFeedback(data,strokes.length));
 return result;
}

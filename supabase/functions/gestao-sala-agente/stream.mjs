// Mark writing only after a text delta arrives. The completed event contains usage and final output.
export async function resposta(res,onText,onAccepted=()=>{}){
 if(!(res.headers.get('content-type')||'').includes('text/event-stream'))return res.json();
 const reader=res.body.getReader(), decoder=new TextDecoder();let buffer='',started=false,done;
 let accepted=false;
 function event(line){
   if(!line.startsWith('data:'))return;
   const raw=line.slice(5).trim();if(!raw||raw==='[DONE]')return;
   const e=JSON.parse(raw);
   if((e.type==='response.created'||e.type==='response.in_progress')&&!accepted){accepted=true;return onAccepted();}
   if(['response.output_text.delta','response.function_call_arguments.delta'].includes(e.type)&&e.delta&&!started){started=true;return onText();}
   if(['response.completed','response.incomplete','response.failed'].includes(e.type))done=e.response;
 }
 while(true){
   const r=await reader.read();buffer+=decoder.decode(r.value,{stream:!r.done});
   const lines=buffer.split('\n');buffer=lines.pop()||'';
   for(const line of lines)await event(line);
   if(r.done){if(buffer)await event(buffer);break;}
 }
 if(!done)throw Error('Fluxo de resposta interrompido.');return done;
}

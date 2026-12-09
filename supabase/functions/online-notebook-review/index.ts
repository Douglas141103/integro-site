import {createClient} from 'npm:@supabase/supabase-js@2.95.3';
import {gradePage} from './grade.mjs';
const url=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
const json=(n:number,v:unknown)=>new Response(JSON.stringify(v),{status:n,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store'}});
const uuid=(s:string|null)=>Boolean(s&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s));
const max=4*1024*1024;
async function limitedBody(req:Request){
 const reader=req.body?.getReader(); if(!reader)throw Error('Foto vazia.');
 const chunks:Uint8Array[]=[];let length=0;
 for(;;){const {value,done}=await reader.read();if(done)break;length+=value.length;if(length>max){await reader.cancel();throw Error('O arquivo ultrapassa 4 MB.');}chunks.push(value);}
 const bytes=new Uint8Array(length);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}return bytes;
}
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:cors});
 if(req.method!=='POST')return json(405,{error:'Use POST.'});
 const token=req.headers.get('Authorization')?.replace(/^Bearer /i,'');
 if(!token)return json(401,{error:'Entre novamente no portal.'});
 const {data:{user},error:authError}=await admin.auth.getUser(token);
 if(authError||!user)return json(401,{error:'Entre novamente no portal.'});
 const u=new URL(req.url),retry=u.searchParams.get('retry'),lesson=u.searchParams.get('lesson'),student=u.searchParams.get('student');
 let bytes:Uint8Array|undefined,digest=null,title='',message='';
 if(retry?!uuid(retry):!uuid(lesson)||!uuid(student))return json(400,{error:'Seleção da aula inválida.'});
 if(!retry){
  try{
   const data=await limitedBody(req);
   const form=await new Response(data,{headers:{'Content-Type':req.headers.get('Content-Type')||''}}).formData();
   const file=form.get('photo');if(!(file instanceof File))throw Error();
   bytes=new Uint8Array(await file.arrayBuffer());if(bytes.length<8||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.at(-2)!==255||bytes.at(-1)!==217)throw Error();
   digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
   title=String(form.get('title')||'Página do caderno').slice(0,150);message=String(form.get('message')||'').slice(0,5000);
  }catch{return json(400,{error:'Envie uma foto JPEG de até 3 MB.'});}
 }
 const {data:job,error}=await admin.rpc('online_notebook_claim',{p_user:user.id,p_lesson:lesson,p_student:student,p_digest:digest,p_title:title,p_message:message,p_retry:retry});
 if(error)return json(error.message.includes('30 páginas')?409:403,{error:error.message.includes('30 páginas')?error.message:'Esta página não está disponível para a sua conta.'});
 if(!job.run)return json(200,{id:job.id,status:job.status});
 const bucket=admin.storage.from('online-classwork'),path=job.id+'/original/'+job.id+'-pagina.jpg';
 const finish=async(result:unknown,missing=false)=>{const {error}=await admin.rpc('online_notebook_finish',{p_id:job.id,p_lease:job.lease,p_result:result,p_missing:missing});if(error)throw Error('Falha ao salvar a revisão.');};
 try{
  if(bytes){const {error}=await bucket.upload(path,bytes,{contentType:'image/jpeg',upsert:false});if(error&&!['409','Duplicate'].includes(String(error.statusCode))&&!/already exists/i.test(error.message))throw error;}
  else{const {data,error}=await bucket.download(path);if(error||!data)throw Error();bytes=new Uint8Array(await data.arrayBuffer());}
 }catch{await finish(null,true);return json(503,{error:'Não foi possível abrir a foto salva. Reenvie a página.'});}
 const original=bytes!;
 const work=async()=>{try{await finish(await gradePage(original,job.guide,Deno.env.get('OPENAI_API_KEY')));}
 catch(error){console.warn('notebook review failed',error instanceof Error&&/^Provedor indisponível \(\d+\)$/.test(error.message)?error.message:'processamento incompleto');await finish(null);}};
 EdgeRuntime.waitUntil(work());
 return json(202,{id:job.id,status:'processing'});
});

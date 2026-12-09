import {validateInkPayload,recognizeInk,InkRecognitionError} from './recognizer.mjs';
import {cardInput,generateCard} from './board-card.mjs';

const origins=new Set(['https://www.institutointegro.com.br','https://institutointegro.com.br']);
const ids=['lesson_id','member_id','client_id','request_id'];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const byteLimit=64*1024;

async function readEnvelope(req,limit){
 if(!req.body)return null;
 const reader=req.body.getReader(),decoder=new TextDecoder();let size=0,text='';
 try{
  while(true){
   const {value,done}=await reader.read();if(done)break;
   size+=value.byteLength;
   if(size>limit){await reader.cancel();throw new RangeError();}
   text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
 }finally{reader.releaseLock();}
}
export function createInkHandler({env,fetcher=fetch,recognize=recognizeInk,generate=generateCard}){
 return async function handle(req){
  const origin=req.headers.get('origin');
  const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin'};
  if(origin&&origins.has(origin)){
   headers['Access-Control-Allow-Origin']=origin;
   headers['Access-Control-Allow-Headers']='authorization, apikey, content-type, x-client-info';
   headers['Access-Control-Allow-Methods']='POST, OPTIONS';
  }
  const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers});
  const error=(status,message)=>reply(status,{error:message});
  if(origin&&!origins.has(origin))return error(403,'Origem não autorizada.');
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST')return error(405,'Use POST.');
  const auth=req.headers.get('authorization')||'';
  if(!/^Bearer [^\s,]+$/i.test(auth))return error(401,'Entre novamente no portal.');
  if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return error(415,'Envie os traços em JSON.');
  const isCard=new URL(req.url).searchParams.get('task')==='board-card';
  const limitBytes=isCard?320*1024:byteLimit;
  if(Number(req.headers.get('content-length'))>limitBytes)return error(413,'Selecione um trecho menor do quadro.');
  const base=env('SUPABASE_URL')?.replace(/\/$/,''),anon=env('SUPABASE_ANON_KEY'),service=env('SUPABASE_SERVICE_ROLE_KEY');
  if(!base||!anon||!service)return error(503,'O reconhecimento está indisponível no momento.');
  try{
   const authResult=await fetcher(base+'/auth/v1/user',{headers:{apikey:anon,Authorization:auth},signal:AbortSignal.timeout(6000)});
   if(!authResult.ok)return [400,401,403].includes(authResult.status)?error(401,'Entre novamente no portal.'):error(503,'Não foi possível verificar a sessão.');
   const user=await authResult.json();
   if(!uuid.test(user?.id||''))return error(401,'Entre novamente no portal.');
   let data;
   try{data=await readEnvelope(req,limitBytes);}
   catch(reason){return reason instanceof RangeError?error(413,'Selecione um trecho menor do quadro.'):error(400,'Dados de reconhecimento inválidos.');}
   const fields=isCard?['kind','prompt','image']:['strokes','mode','contextStrokes'];
   if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(key=>!ids.includes(key)&&!fields.includes(key))||
      !ids.every(key=>typeof data[key]==='string'&&uuid.test(data[key]))){
    return error(400,'Confira os dados da sala e o conteúdo enviado.');
   }
   let input;
   if(isCard){
    input=cardInput(data);
    if(!input)return error(400,'Escreva o conteúdo ou envie uma imagem legível.');
   }else{
    input={strokes:data.strokes};
    if(Object.hasOwn(data,'mode'))input.mode=data.mode;
    if(Object.hasOwn(data,'contextStrokes'))input.contextStrokes=data.contextStrokes;
    validateInkPayload(input);
   }
   if(req.signal.aborted)return error(408,'O pedido foi cancelado.');
   const reservation=await fetcher(base+'/rest/v1/rpc/online_ink_reserve',{
    method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},
    body:JSON.stringify({p_user:user.id,p_lesson:data.lesson_id,p_member:data.member_id,p_client:data.client_id,p_request:data.request_id}),
    signal:AbortSignal.timeout(6000)
   });
   if(!reservation.ok)return error(503,'Não foi possível verificar a disponibilidade do reconhecimento.');
   const status=await reservation.json();
   if(status==='denied')return error(403,'Entre na aula como professor para usar o reconhecimento.');
   if(status==='duplicate')return error(409,'Este pedido já foi recebido.');
   const limit=typeof status==='string'&&/^(user_limit|global_limit)(?::(\d{1,5}))?$/.exec(status);
   if(limit)return reply(429,{code:limit[1],retryAfterSeconds:Math.max(1,Math.min(86400,Number(limit[2])||60)),
    error:limit[1]==='global_limit'?'Limite diário de revisões do quadro atingido.':'Limite temporário de revisões do professor atingido.'});
   if(status!=='reserved')return error(503,'O reconhecimento está indisponível no momento.');
   if(req.signal.aborted)return error(408,'O pedido foi cancelado.');
   const result=await (isCard?generate:recognize)(input,{apiKey:env('OPENAI_API_KEY'),signal:req.signal});
   return reply(200,result);
  }catch(reason){
   if(reason instanceof InkRecognitionError)return error(reason.status,reason.message);
   return error(503,isCard?'A IA não conseguiu preparar o box. Confira o enunciado e tente novamente.':'Não foi possível concluir o reconhecimento agora.');
  }
 };
}

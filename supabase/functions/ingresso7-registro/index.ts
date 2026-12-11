const origin = "https://www.institutointegro.com.br";
const cors = {"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"content-type,x-ficha,x-folha","Access-Control-Allow-Methods":"POST,OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
const root = Deno.env.get("SUPABASE_URL")!;
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = {apikey:key, Authorization:"Bearer "+key};
const table="/rest/v1/diagnostico_ingresso7_fichas";
const bucket="ingresso7-fotos";
function out(obj:unknown,status=200){return new Response(JSON.stringify(obj),{status,headers:{...cors,"Content-Type":"application/json"}})}
async function req(path:string, method="GET", data?:any, more:Record<string,string>={}){
 const raw=data instanceof Uint8Array;
 const res=await fetch(root+path,{method,headers:{...admin,"Content-Type":raw?"image/jpeg":"application/json",...more},body:data===undefined?undefined:raw?data:JSON.stringify(data)});
 if(!res.ok)throw Error("storage");return await res.text();
}
Deno.serve(async r=>{
 if(r.method==="OPTIONS")return new Response(null,{headers:cors});
 if(r.method!=="POST")return out({},405);
 const token=r.headers.get("x-ficha")||"";
 if(!/^[a-f0-9]{64}$/.test(token))return out({erro:"Abra o QR da capa."},403);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,"0")).join("");
 const row=table+"?chave_hash=eq."+hash;
 try{
 const get=async()=>JSON.parse(await req(row+"&select=pasta,inicio,fim,entregue,folhas,titulo,modalidade"))[0];
 let s=await get();if(!s)return out({erro:"Código inválido."},403);
 const action=new URL(r.url).searchParams.get("acao");const now=new Date().toISOString();
 const total=s.folhas+1;
 const photos=async()=>JSON.parse(await req("/storage/v1/object/list/"+bucket,"POST",{prefix:s.pasta+"/",limit:100})).map((v:any)=>v.name).filter((v:string)=>/^\d{2}\.jpg$/.test(v) && Number(v.slice(0,2))>=1 && Number(v.slice(0,2))<=total).sort();
 if(action==="estado")return out({folhas:s.folhas,titulo:s.titulo,modalidade:s.modalidade,inicio:s.inicio,fim:s.fim,entregue:s.entregue,fotos:s.inicio?await photos():[]});
 if(s.entregue)return out({entregue:s.entregue});
 if(action==="iniciar"){
 const body=await r.json();const name=String(body.nome||"").trim().replace(/\s+/g," ");if(name.length>160||!/^\S+\s+\S+/.test(name))return out({erro:"Digite o nome completo."},400);
 await req(row+"&inicio=is.null","PATCH",{nome:name,inicio:now});return out({inicio:(await get()).inicio});
 }
 if(!s.inicio)return out({erro:"Inicie a avaliação."},409);
 if(action==="parar"){await req(row+"&fim=is.null","PATCH",{fim:now});return out({fim:(await get()).fim})}
 if(action==="foto"){
 if(!s.fim)return out({erro:"Toque em Prova encerrada antes de enviar as fotos."},409);
 const n=Number(r.headers.get("x-folha"));if(!Number.isInteger(n)||n<1||n>total)return out({},400);
 if(Number(r.headers.get("content-length"))>2097152)return out({},413);
 const buf=new Uint8Array(await r.arrayBuffer());if(buf.length<100||buf.length>2097152||buf[0]!==255||buf[1]!==216||buf[2]!==255)return out({erro:"Foto inválida."},400);
 const path="/storage/v1/object/"+bucket+"/"+s.pasta+"/"+String(n).padStart(2,"0")+".jpg";
 await req(path,"POST",buf,{"x-upsert":"true"});return out({folha:n});
 }
 if(action==="entregar"){
 if(!s.fim|| (await photos()).length!==total)return out({erro:"Confira o horário final e todas as fotos da prova e a foto do rascunho."},409);
 const b=await r.json(), opts=["Sim","Em parte","Não","Não observei"];if(!Array.isArray(b.marcas)||b.marcas.length!==6||b.marcas.some((x:unknown)=>!opts.includes(String(x)))||typeof b.nota!=="string"||b.nota.length>600)return out({erro:"Confira as observações."},400);
 await req(row+"&entregue=is.null","PATCH",{entregue:now,observacoes:{versao:1,itens:["iniciou_sem_ajuda","releu","tentou_outra_estrategia","explicou","pediu_ajuda","fez_pausa"],marcas:b.marcas,nota:b.nota}});return out({entregue:(await get()).entregue});
 }return out({},404);
 }catch{return out({erro:"O registro não foi confirmado. Tente novamente."},503)}
});

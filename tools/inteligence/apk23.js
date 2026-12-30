// A local Android package. The runtime is fixed. Only data, name and icon change.
// Web Crypto supplies the keypair and signs the certificate and APK v2 block.
import model from './aplicativo/modelo.json'
import {zipSync,strToU8} from 'fflate'
const b64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
const join=(...xs)=>{
 const data=new Uint8Array(xs.reduce((n,x)=>n+x.length,0))
 let i=0;for(const x of xs){data.set(x,i);i+=x.length}return data
}
const u16=n=>Uint8Array.of(n,n>>>8),u32=n=>Uint8Array.of(n,n>>>8,n>>>16,n>>>24)
const u64=n=>join(u32(n),u32(0))
const lp=v=>join(u32(v.length),v)
const der=(t,...a)=>{
 const x=join(...a),n=x.length
 return join([t],n<128?[n]:n<256?[129,n]:[130,n>>8,n&255],x)
}
const seq=(...a)=>der(48,...a)
const alg=seq(der(6,[42,134,72,134,247,13,1,1,11]),[5,0])
const digest=async data=>new Uint8Array(await crypto.subtle.digest('SHA-256',data))
const sign=async(k,b)=>new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',k,b))
async function createSigner(){
 const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},false,['sign','verify'])
 const pub=new Uint8Array(await crypto.subtle.exportKey('spki',keys.publicKey))
 const serial=crypto.getRandomValues(new Uint8Array(16));serial[0]=1
 const cn=seq(der(49,seq(der(6,[85,4,3]),der(12,strToU8('Apps - Criador local')))))
 const validity=seq(der(23,strToU8('240101000000Z')),der(24,strToU8('20600101000000Z')))
 const tbs=seq(der(160,[2,1,2]),der(2,serial),alg,cn,validity,cn,pub)
 const cert=seq(tbs,alg,der(3,[0],await sign(keys.privateKey,tbs)))
 const tag=Array.from((await digest(cert)).slice(0,10),b=>b.toString(16).padStart(2,'0')).join('')
 return {key:keys.privateKey,pub,cert,pkg:'br.com.institutointegro.apps.a'+tag}
}
function keyTable(){
 return new Promise((ok,fail)=>{
  const db=indexedDB.open('integroApps23',1)
  db.onupgradeneeded=()=>db.result.createObjectStore('signers')
  db.onsuccess=()=>ok(db.result);db.onerror=()=>fail(db.error)
 })
}
async function signer(id,remove=false){
 if(!id)return createSigner()
 const db=await keyTable()
 try{
  const read=()=>new Promise((ok,fail)=>{
   const r=db.transaction('signers').objectStore('signers').get(id)
   r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)
  })
  if(!remove){const prior=await read();if(prior)return prior}
  const next=remove?null:await createSigner()
  return await new Promise((ok,fail)=>{
   const tx=db.transaction('signers','readwrite'),store=tx.objectStore('signers')
   if(remove)store.delete(id);else store.add(next,id)
   tx.oncomplete=()=>ok(next);tx.onabort=()=>fail(tx.error)
  })
 }finally{db.close()}
}
export async function deleteKey(id){if(id)await signer(id,true)}
const utf16=s=>{const b=new Uint8Array(s.length*2);for(let i=0;i<s.length;i++)b.set(u16(s.charCodeAt(i)),2*i);return b}
function manifest(pkg,title){
 const pool=model.pool.slice()
 pool[25]=pkg;pool[33]=Array.from(title.replace(/[\u0000-\u001f\u007f]/g,'').trim()).slice(0,42).join('')||'App'
 const start=28+4*pool.length
 let length=0
 const offsets=[],strings=pool.map(s=>{
  const v=join(u16(s.length),utf16(s),u16(0));offsets.push(u32(length));length+=v.length;return v
 })
 const pad=new Uint8Array((-length)&3)
 const table=join(u32(0x1c0001),u32(start+length+pad.length),u32(pool.length),u32(0),u32(0),u32(start),u32(0),...offsets,...strings,pad)
 const tail=b64(model.tail)
 tail.set(u32(Math.max(1,Math.floor(Date.now()/1000)-1577836800)),model.code)
 return join(u32(0x80003),u32(8+table.length+tail.length),table,tail)
}
async function v2(z,{key,cert,pub}){
 const offset=z.length-22,cd=new DataView(z.buffer,z.byteOffset).getUint32(offset+16,true)
 const parts=[z.slice(0,cd),z.slice(cd,offset),z.slice(offset)],chunks=[]
 for(const part of parts)for(let i=0;i<part.length;i+=1048576){
  const piece=part.subarray(i,i+1048576)
  chunks.push(await digest(join([0xa5],lp(piece))))
 }
 const hash=await digest(join([0x5a],u32(chunks.length),...chunks))
 const record=v=>lp(join(u32(0x0103),lp(v)))
 const data=join(lp(record(hash)),lp(lp(cert)),u32(0))
 const signature=await sign(key,data)
 const signer=join(lp(data),lp(record(signature)),lp(pub))
 const pair=join(u32(0x7109871a),lp(lp(signer)))
 const size=u64(pair.length+32)
 const block=join(size,u64(pair.length),pair,size,strToU8('APK Sig Block 42'))
 parts[2].set(u32(cd+block.length),16)
 return join(parts[0],block,parts[1],parts[2])
}
export async function buildApk(html,title,icon,id){
 if(!crypto.subtle)throw Error('Abra o Intelligence em HTTPS para criar um APK.')
 const keys=await signer(id),resources=b64(model.resources)
 resources.fill(0,92,348);resources.set(utf16(keys.pkg),92)
 let offset=0
 const entries={}
 function stored(name,data){
  const pad=(-(offset+30+name.length))&3
  entries[name]=[data,{level:0,extra:{51966:new Uint8Array(pad)}}]
  offset+=34+name.length+pad+data.length
 }
 stored('resources.arsc',resources)
 stored('classes.dex',b64(model.dex))
 stored('res/drawable-xxxhdpi-v4/icone.png',icon)
 entries['AndroidManifest.xml']=manifest(keys.pkg,title)
 entries['assets/index.html']=strToU8(html)
 return v2(zipSync(entries,{level:6}),keys)
}

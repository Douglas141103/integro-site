export function el(p,t='div',text,cls){
 const e=document.createElement(t)
 if(cls)e.className=cls
 if(text!=null)e.textContent=text
 p.append(e);return e
}
export function btn(p,label,fn,cls=''){
 const b=el(p,'button',label,cls);b.type='button'
 b.onclick=async ev=>{ev.preventDefault();ev.stopPropagation()
  try{await fn(b)}catch(err){notice(p,err.message||'Não foi possível concluir.')}
 }
 return b
}
export function field(p,title,val='',type='text',max=180){
 const f=el(el(p,'label',title),type==='area'?'textarea':'input')
 if(type!=='area')f.type=type
 if(type==='number')f.step='any'
 f.value=val;f.maxLength=max;return f
}
export function select(p,title,list,start){
 const f=el(el(p,'label',title),'select')
 for(let [v,t] of list)el(f,'option',t).value=v
 if(start!=null)f.value=start
 return f
}
export function row(p){return el(p,'div',null,'xrow')}
export function box(p){return el(p,'div',null,'xbox')}
export function note(p,s){return el(p,'p',s,'xnote')}
export function notice(p,s){let t=p.querySelector(':scope > .xmsg')||el(p,'div','','xmsg');t.setAttribute('role','status');t.textContent=s;return t}
export const fold=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
export const fmt=n=>Number(n.toFixed(3)).toLocaleString('pt-BR',{maximumFractionDigits:3})
export const reduce=()=>matchMedia('(prefers-reduced-motion:reduce)').matches
export function kv(owner){
 const prefix='integro22.'+encodeURIComponent(owner||'visitante')+'.'
 return {get(k,d){try{return JSON.parse(localStorage.getItem(prefix+k))??d}catch{return d}},
  set(k,v){try{if(v==null)localStorage.removeItem(prefix+k);else localStorage.setItem(prefix+k,JSON.stringify(v))}
   catch{throw Error('Não foi possível salvar no dispositivo. Confira o espaço disponível.')}
  }}
}
export function plotArea(p,desc,w=620,h=315){
 const canvas=el(p,'canvas',null,'xcanvas')
 canvas.width=w*2;canvas.height=h*2;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',desc)
 const c=canvas.getContext('2d');c.scale(2,2)
 return {c,canvas,w,h}
}
export function invalidate(p){p.dispatchEvent(new Event('xpstop'))}
export function cleanup(p,fn){p.addEventListener('xpstop',fn,{once:true})}
const style=el(document.head,'style')
style.textContent=`
#x22,.x22{--xink:#103c34;--mut:#49655e;color:var(--xink);line-height:1.48;text-align:left;font-size:14px;overflow-wrap:anywhere;letter-spacing:0;font-family:Inter,system-ui,sans-serif}
#x22{width:min(860px,96vw);max-width:none;height:min(900px,93dvh);max-height:94dvh;padding:0;border:0;border-radius:24px;background:#f7faf9;overflow:hidden;box-shadow:0 12px 65px #001e2247}
#x22[open]{display:flex;flex-direction:column}
#x22::backdrop{background:#081f24a1;backdrop-filter:blur(5px)}
.x22 *{box-sizing:border-box;min-width:0}
.x22 .xhead,.x22 .xtabs{flex:none;display:flex;align-items:center;gap:6px;background:#fff;padding:13px 18px;border-bottom:1px solid #dfeae5}
.x22 .xhead strong{flex:1;font-size:17px;line-height:1.25;letter-spacing:-.5px}
.x22 .xtabs{overflow:auto;padding:8px 14px;scrollbar-width:thin}
.x22 .xtabs button{flex:none;border:none;border-radius:18px;background:transparent;padding:8px 12px}
.x22 .xpanel{padding:20px;overflow:auto;overscroll-behavior:contain;flex:1;min-height:0;scrollbar-width:thin}
.x22 .xpanel:after{display:block;content:'';height:28px}
.x22 button,.ans .xlinks button,#studio21 .xrow button{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:37px;padding:8px 13px;border:1px solid #cfe4da;border-radius:12px;background:white;color:#006548;font:620 13px/1.3 Inter,system-ui,sans-serif;text-align:center;cursor:pointer;white-space:normal;overflow-wrap:anywhere;transition:background .15s}
.x22 button:hover,#studio21 .xrow button:hover{background:#e0f4eb}
.x22 button:disabled{opacity:.5;cursor:default}
.x22 button.xprimary,.x22 button[aria-pressed=true],#studio21 .xrow .xprimary{background:#00684e;border-color:#00684e;color:white}
.x22 button.xdanger{color:#a53f2d}
.x22 :is(input,select,textarea){display:block;box-sizing:border-box;width:100%;max-width:100%;padding:10px;margin-top:5px;min-height:38px;background:white;border:1px solid #c0dad0;border-radius:10px;font:450 14px/1.4 Inter,system-ui,sans-serif;color:#173d32;outline-offset:2px}
.x22 textarea{min-height:98px;resize:vertical}
.x22 input[type=range]{padding:0;min-height:25px;accent-color:#007956}
.x22 label{display:block;color:#29564b;font-size:13px;font-weight:610;margin:8px 0}
.x22 .xrow{display:flex;flex-wrap:wrap;align-items:center;gap:7px;margin:10px 0}
.x22 .xrow label{flex:1 1 118px;margin:0}
.x22 .xgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,215px),1fr));gap:10px}
.x22 .xbox{border:1px solid #d6e6df;background:white;border-radius:17px;padding:16px;margin:12px 0;overflow-wrap:anywhere}
.x22 .xgrid>.xbox{margin:0}
.x22 h2,.x22 h3,.x22 h4,.ans .x22 h3{margin:0 0 .5em;line-height:1.25;letter-spacing:-.025em;font-weight:730;color:#103c34;text-align:left}
.x22 h2{font-size:23px}.x22 h3,.ans .x22 h3{font-size:18px}.x22 h4{font-size:15px}
.x22 p,.ans .x22 p{margin:7px 0;line-height:1.55;text-align:left;white-space:pre-line}
.x22 .xnote,.ans .x22 .xnote{color:#48665b;font-size:13px}
.x22 .xmsg,.x22 .xresult{padding:12px 14px;border-radius:12px;background:#e6f5ee;color:#0b5e49;margin:10px 0;font-size:14px;white-space:pre-line;font-weight:550}
.x22 .xwarn{background:#fff0d8;color:#7e4400}
.x22 .xhero{background:linear-gradient(115deg,#063e36,#056f52);color:white;padding:19px;border-radius:17px;margin:0 0 15px}
.x22 .xhero :is(h2,h3){color:white}
.x22 .xhero p{color:#d7f7e8;font-size:13px}
.x22 .xeyebrow{display:block;letter-spacing:.1em;font-size:10px;text-transform:uppercase;color:#067456;font-weight:750;margin-bottom:6px}
.x22 .xhero .xeyebrow{color:#93f0ca}
.x22 .xcanvas{display:block;width:100%;height:auto;max-height:none;border-radius:14px;margin:10px auto;background:#eef6f3}
.x22 .xcard{background:#f3f8f6;border:1px solid #cfe5dd;padding:16px;border-radius:18px;margin:12px 0}
.x22 .xkey{font-weight:700;font-size:22px;line-height:1.16;color:#005940;display:block;margin-top:5px;font-variant-numeric:tabular-nums}
.x22 .xmetric{flex:1 1 102px;padding:12px;border-radius:13px;background:#e6f4ef;font-size:12px;font-weight:560}
.x22 .xmetric:nth-child(2){background:#eaf1ff}.x22 .xmetric:nth-child(3){background:#f0ecff}
.x22 .xoption{width:100%;margin-top:7px;text-align:left;justify-content:flex-start;min-height:44px}
.x22 .xoption.right{background:#d3f5e4;color:#065e3a;opacity:1}
.x22 .xoption.wrong{background:#fee4dc;color:#862e1f;opacity:1}
.x22 .xwrap{overflow:auto;max-width:100%;max-height:390px}
.x22 table{border-collapse:collapse;width:100%;font-size:13px}
.x22 td,.x22 th{padding:9px;border:1px solid #dae9e2;vertical-align:top;min-width:72px;text-align:left;white-space:pre-line}
.x22 th{color:#155842;background:#e8f4ef;position:sticky;top:0}
.x22 summary{cursor:pointer;padding:7px 0;color:#065940;font-weight:650}
.x22 .xchip{font-size:12px;color:#0d5b48;background:#e1f5eb;border-radius:24px;padding:5px 10px}
.ans .xlinks{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:9px 0 16px}
.ans .xlinks button{padding:6px 10px;min-height:31px;font-size:12px;border-radius:18px}
.ans .xlinks button:first-child{background:#e0f5ec;color:#04583f;border-color:transparent}
.ans .xlinks button:hover{background:#d1ede1}
.x22 :focus-visible{outline:3px solid #229777;outline-offset:2px}
.x22 .xhero button{color:#005941}
.x22 a{color:#075d49;text-decoration:underline}
@media(max-width:600px){
 #x22{width:100vw;height:96dvh;max-height:97dvh;border-radius:19px 19px 0 0;margin:auto 0 0}
 .x22 .xhead{padding:10px 12px}.x22 .xpanel{padding:13px 13px max(15px,env(safe-area-inset-bottom))}
 .x22 .xtabs{padding:7px 9px;flex-wrap:wrap;gap:3px}
 .x22 .xtabs button{font-size:12px;padding:7px 9px;min-height:30px}
 .x22 .xbox{padding:13px}.x22 .xkey{font-size:18px}
 .x22 .xhero{padding:15px}.x22 .xmetric{flex-basis:90px;padding:10px}
 .x22 .xrow{gap:6px}.x22 button{padding:8px 10px}
}
`
style.textContent+=`
#studio21 .xentries{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));margin:10px 0 15px}
#studio21 .xentries button{width:100%;height:100%;padding:9px 5px;font-size:13px}
.ans .xlinks button.xalert{background:#fff1dc;color:#904014}
.ans .xfit22{overflow-x:auto;max-width:100%;overflow-wrap:anywhere}
.x22 .xtree{padding-left:18px;margin:12px 0;border-left:2px solid #add9ca}
.x22 .xtree>div{position:relative;margin:18px 0}
.x22 .xtree>div:before{content:'';position:absolute;left:-24px;top:2px;background:#22845c;border-radius:50%;width:10px;height:10px}
.x22 .xcinema{padding:clamp(16px,4vw,42px);border-radius:20px;background:radial-gradient(circle at 90% 0%,#08644f,#092d2a 75%);color:#fafffe}
.x22 .xcinema[data-tone=example]{background:linear-gradient(145deg,#134a66,#0f2937)}
.x22 .xcinema[data-tone=question]{background:linear-gradient(145deg,#463277,#271849)}
.x22 .xcinema .xeyebrow{color:#a9f1db;font-size:12px}
.x22 .xcinema .xline{min-height:min(32vh,260px);padding:20px 0;font:550 clamp(20px,3.8vw,33px)/1.36 Manrope,system-ui;letter-spacing:-.022em;text-wrap:pretty}
.x22 .xcinema progress{width:100%;height:6px;accent-color:#69dfb6}
.x22 .xcinema mark{color:#a5ffce;background:transparent;font-weight:800}
.x22 .xcode{font:14px/1.55 monospace;min-height:250px;tab-size:2}
.x22 .sgraph{width:100%;max-width:520px}
.x22 .snotice{white-space:pre-line}
.x22 .xpanel>.xhero .xnote{color:#d7f7e8}
.x22 .xhero button{background:white}
.x22 .xwrap .xrow{margin:0}
.x22 button{touch-action:manipulation}
.x22 button.xprimary:hover{background:#04543d}
@media(max-width:420px){.x22 .xtabs{gap:3px}.x22 .xtabs button{padding:6px 7px}.x22 .xgrid{gap:6px}.x22 .xmetric{padding:9px}.x22 .xrow{row-gap:9px}}
`
style.textContent+=`
.x22 .xtabs,.ans .xlinks{flex-direction:row;margin:0;flex-wrap:wrap}
.ans .xlinks{margin:12px 0}
.x22 .xtabs button,.ans .xlinks button{width:auto}
.x22 .xhead{height:auto;min-height:54px}
.x22 input[type=range]{margin:6px 0 0 0;border:none}
.x22 .xpanel{padding-top:12px}
.x22 .xpanel>label:first-child{margin-top:0}
.x22 .xkey{font-size:clamp(16px,2vw,22px)}
.x22 .xhero .xeyebrow,.x22 .xcinema .xeyebrow{margin-top:0}
.x22 .xwrap{overscroll-behavior:contain}
@media(max-width:600px){.x22 .xtabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));align-items:stretch}.x22 .xtabs button{font-size:11.5px;padding-inline:2px;border-radius:10px}}
@media(max-width:350px){.x22 .xtabs{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-height:500px){.x22 .xtabs{display:flex;flex-wrap:nowrap}.x22 .xtabs button{padding:5px 9px}}
`

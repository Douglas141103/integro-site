import {readingRoute} from './readingRoute26.ts'
const css=document.createElement('style')
css.textContent=`
#turns .rdFigure{display:flex;align-items:center;gap:13px;width:fit-content;max-width:min(100%,460px);margin:12px 0 22px;padding:0;text-align:left;break-inside:avoid;color:#174638}
#turns .rdThumb{padding:0;position:relative;overflow:hidden;flex:none;width:clamp(92px,28vw,138px);max-width:42%;aspect-ratio:1.38;background:#e9f2ed;border:1px solid #d2e5dd;border-radius:12px;cursor:zoom-in;display:grid;place-items:center}
#turns .rdThumb img{width:100%;height:100%;object-fit:cover;display:block;margin:0;max-height:100%;position:absolute;inset:0}
#turns .rdThumb:not(.photo) img{object-fit:contain;background:white}
.rdZoom{position:absolute;bottom:5px;right:5px;background:#0b282bcd;display:grid;place-items:center;color:white;width:25px;height:25px;border-radius:8px}
.rdZoom svg{width:15px;height:15px}
.rdFigure figcaption,.rdCredits{display:flex;flex-direction:column;align-items:flex-start;gap:4px;min-width:0;overflow-wrap:anywhere;text-align:left;font:600 14px/1.38 Inter,system-ui,sans-serif}
.rdFigure small,.rdCredits small{font:550 11.5px/1.45 Inter,system-ui,sans-serif;color:#47685e;letter-spacing:.01em}
#turns .rdFigure a,#turns .rdSources a,.rdCredits a{font:550 12px/1.38 Inter,system-ui,sans-serif;color:#006749;text-decoration:underline;text-underline-offset:2px;white-space:normal;overflow-wrap:anywhere;display:inline}
#turns .prose a.rdCitation{font-size:11.5px;line-height:1;font-weight:650;color:#08795b;vertical-align:super;text-decoration:none;white-space:nowrap;padding:2px}
#turns .prose a.rdCitation:hover{text-decoration:underline}
#turns .rdSources{border-top:1px solid #dfe9e4;margin:18px 0 6px;padding-top:10px;font:550 13px/1.55 Inter,system-ui,sans-serif;letter-spacing:0;color:#315649}
#turns .rdSources summary{cursor:pointer;font-weight:650;color:#1e5947;padding:4px 0}
#turns .rdSources a{display:block;padding:7px 0;width:fit-content;max-width:100%;font-size:13px}
#turns .rdNote{color:#52685f;font:450 13px/1.5 Inter,system-ui,sans-serif;display:block;margin:10px 0}
#rdViewer{position:fixed;inset:0;margin:auto;padding:0;border:none;border-radius:19px;width:min(970px,96vw);max-width:96vw;max-height:94vh;max-height:94dvh;background:white;color:#173b30;box-shadow:0 18px 76px #001e1d42;overflow:hidden}
#rdViewer[open]{display:flex;flex-direction:column}
#rdViewer::backdrop{background:#031c1cd4}
#rdViewer .rdBar{padding:8px 12px;display:flex;align-items:center;gap:6px;border-bottom:1px solid #e5ece8;flex:none}
#rdViewer .rdBar span{flex:1;min-width:0;font-size:13px;font-weight:650;text-align:left}
#rdViewer .rdBar button{display:grid;place-items:center;min-width:40px;height:40px;border:1px solid #d7e6df;border-radius:12px;padding:0 8px;font:600 17px Inter,system-ui;color:#16513d}
#rdViewer .rdBar button:last-child{background:#0a684b;color:white;font-size:23px}
#rdViewer .rdBar button:disabled{opacity:.45;cursor:default}
#rdViewer .rdCanvas{min-height:60px;height:min(62vh,650px);height:min(62dvh,650px);background:#f0f4f2;overflow:auto;overscroll-behavior:contain;display:block}
#rdViewer .rdCanvas img{object-fit:contain;display:block;max-width:none;max-height:none;cursor:zoom-in;margin:auto;background:transparent}
#rdViewer .rdCredits{padding:13px 17px 16px;max-height:22vh;max-height:22dvh;overflow:auto;flex:none;display:block}
#rdViewer .rdCredits>*{margin:3px 0;display:block}
@media(max-height:460px){#rdViewer .rdCredits{padding:6px 14px}#rdViewer .rdBar{padding:4px 10px}#rdViewer .rdCanvas{height:55vh}}
@media print{#rdViewer,.rdZoom{display:none!important}}
`
document.head.append(css)
const el=(p,t,c,s)=>{const n=document.createElement(t);if(c)n.className=c;if(s)n.textContent=s;p.append(n);return n}
const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
function link(p,url,label){
 try{
  const u=new URL(url)
  if(!/^https?:$/.test(u.protocol)||u.username||u.password)return
  const a=el(p,'a','',label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a
 }catch{}
}
const types={photo:'Imagem de acervo',map:'Mapa esquemático · IA',illustration:'Ilustração · IA'}
let viewer
export function closeReading(){
 if(!viewer?.open)return false
 viewer.close();return true
}
function enlarge(src,item,origin){
 const d=el(document.body,'dialog','raw');viewer=d;d.id='rdViewer'
 d.setAttribute('aria-labelledby','rdName')
 const bar=el(d,'div','rdBar')
 el(bar,'span','',types[item.type])
 const make=(s,label)=>{const b=el(bar,'button','',s);b.type='button';b.setAttribute('aria-label',label);b.title=label;return b}
 const minus=make('−','Diminuir'),reset=make('100%','Ajustar à janela'),plus=make('+','Ampliar'),close=make('×','Fechar imagem')
 const stage=el(d,'div','rdCanvas');stage.tabIndex=0
 const im=el(stage,'img');im.src=src;im.alt=item.title
 const foot=el(d,'div','rdCredits');el(foot,'div','',item.title).id='rdName'
 if(item.type==='photo'){
  el(foot,'small','',[item.caption,item.author,item.license].filter(Boolean).join(' · '))
  link(foot,item.link,'Ficha e créditos no Wikimedia Commons')
  if(item.rights)link(foot,item.rights,'Ver licença')
 }else el(foot,'small','',item.type==='map'?'Mapa ilustrativo gerado por IA, sem escala. Confira limites e nomes nas fontes do texto.':'Imagem gerada por IA para explicar o texto.')
 let z=1
 function zoom(n){
  const cx=(stage.scrollLeft+stage.clientWidth/2)/z,cy=(stage.scrollTop+stage.clientHeight/2)/z
  z=Math.max(1,Math.min(4,n))
  im.style.width=im.style.height=z*100+'%';reset.textContent=z*100+'%'
  im.style.cursor=z===1?'zoom-in':'zoom-out'
  stage.scrollLeft=cx*z-stage.clientWidth/2;stage.scrollTop=cy*z-stage.clientHeight/2
  minus.disabled=z===1;plus.disabled=z===4
 }
 minus.onclick=()=>zoom(z-.5);plus.onclick=()=>zoom(z+.5);reset.onclick=()=>zoom(1);im.onclick=()=>zoom(z===1?2:1)
 close.onclick=()=>d.close()
 d.onkeydown=e=>{if(['+','=','-','0','Escape'].includes(e.key)){e.stopPropagation();e.preventDefault();if(e.key==='Escape')d.close();else zoom(e.key==='0'?1:z+(e.key==='-'?-.5:.5))}}
 d.onclick=e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}
 d.onclose=()=>{d.remove();if(viewer===d)viewer=null;if(origin.isConnected)origin.focus({preventScroll:true})}
 d.showModal();zoom(1);close.focus({preventScroll:true})
}
const slugs=s=>fold(s).split(' ').filter(w=>w.length>=4)
function insert(prose,data){
 if(!prose.isConnected||data?.v!==26||!Array.isArray(data.items)||!Array.isArray(data.images))return
 const blocks=[...prose.querySelectorAll(':scope > p,:scope > ul,:scope > ol,:scope > blockquote,:scope > .scard')].filter(n=>!n.matches('.r-tools,.r-check')&&n.textContent.trim())
 const used=new Map()
 const contexts=new Map()
 let heading=''
 for(const block of prose.children){
  if(block.matches('h1,h2,h3,h4,h5,h6'))heading=block.textContent
  if(blocks.includes(block)){contexts.set(block,fold(heading+' '+block.textContent));heading=''}
 }
 data.items.forEach((item,i)=>{
  const raw=data.images[i]
  if(!item||!Object.prototype.hasOwnProperty.call(types,item.type)||typeof raw!=='string'||raw.length>3500000||!/^\/9j\/[A-Za-z0-9+/]+=*$/.test(raw)||!item.title)return
  if(item.type==='photo'&&!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(item.link))return
  const phrase=fold(item.anchor),words=slugs(item.anchor)
  let node=blocks[Math.min(i,blocks.length-1)],best=0
  for(const n of blocks){
   const text=contexts.get(n)||''
   const score=(phrase&&text.includes(phrase)?8:0)+words.filter(w=>text.includes(w)).length-(used.has(n)?2:0)
   if(score>best){best=score;node=n}
  }
  const figure=document.createElement('figure');figure.className='rdFigure raw'
  const b=el(figure,'button','rdThumb '+item.type);b.type='button';b.setAttribute('aria-label','Ampliar imagem · '+item.title)
  const img=el(b,'img');img.loading='lazy';img.alt=item.title;img.decoding='async'
  img.onerror=()=>figure.remove()
  const src='data:image/jpeg;base64,'+raw;img.src=src
  el(b,'span','rdZoom').innerHTML='<svg aria-hidden="true" viewBox="0 0 20 20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"><path d="M3 8V3h5M12 3h5v5M17 12v5h-5M8 17H3v-5"/></svg>'
  const c=el(figure,'figcaption');el(c,'small','',types[item.type]);el(c,'span','',item.title)
  if(item.type==='photo')link(c,item.link,'Wikimedia Commons · '+item.license)
  else el(c,'small','',item.type==='map'?'Sem escala · Toque para ampliar':'Toque para ampliar')
  b.onclick=()=>enlarge(src,item,b)
  if(node){(used.get(node)||node).after(figure);used.set(node,figure)}
  else prose.prepend(figure)
 })
}
export function enrich26(x,prose,picture,call){
 const adaptive=x.kind==='estudo26'
 const urls=new Set()
 if(adaptive){try{for(const s of JSON.parse(x.answer).fontes26||[])urls.add(s)}catch{}}
 else for(const a of prose.querySelectorAll('a[href]')){
  urls.add(a.href)
  const u=new URL(a.href)
  if(a.textContent===u.hostname.replace(/^www\./,'')){
   const n=[...urls].indexOf(a.href)+1
   a.textContent='['+n+']';a.classList.add('rdCitation')
   a.title=u.hostname;a.setAttribute('aria-label','Fonte '+n+' · '+u.hostname)
  }
 }
 if(urls.size){
  const d=el(prose,'details','rdSources raw')
  el(d,'summary','',urls.size===1?'1 fonte consultada':urls.size+' fontes consultadas')
  let i=0
  for(const href of urls)try{const u=new URL(href);const name=decodeURIComponent(u.pathname.split('/').filter(Boolean).pop()||'').replace(/[-_]+/g,' ').replace(/\.html?$/i,'').slice(0,85)
   link(d,href,(++i)+'. '+u.hostname.replace(/^www\./,'')+(name?' · '+name:''))}catch{}
 }
 if(x.missingVisual)el(prose,'small','rdNote','Parte dos recursos visuais ficou indisponível. O texto e as fontes continuam disponíveis.')
 if(!picture)return
 const draw=v=>{try{insert(prose,JSON.parse(v))}catch{}}
 if(typeof picture==='string')draw(picture)
 else{
  const load=()=>call('picture',{id:x.id,figures:1}).then(r=>draw(r.image)).catch(()=>{if(prose.isConnected){const b=el(prose,'button','rdNote','Tentar carregar as imagens');b.onclick=()=>{b.remove();load()}}})
  if(!window.IntersectionObserver)load()
  else{const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){io.disconnect();load()}},{rootMargin:'450px'});io.observe(prose)}
 }
}
export async function sendReading26(info,phase,signal,normal){
 if(!readingRoute(info))return normal()
 const status=phase.querySelector('[role=status]')
 const say=s=>{if(status)status.textContent=s}
 say('Preparando a leitura e as fontes…')
 const r=await fetch('https://kvdfnmwuxmpalsyuytwt.supabase.co/functions/v1/integro-leitura',{method:'POST',headers:{'content-type':'application/json'},signal,body:JSON.stringify(info),cache:'no-store'})
 if(!r.ok)throw Error('network')
 let data
 if(!r.headers.get('content-type')?.includes('ndjson'))data=await r.json()
 else{
  const reader=r.body.getReader(),dec=new TextDecoder()
  let tail=''
  while(true){
   const {value,done}=await reader.read()
   tail+=dec.decode(value,{stream:!done})+(done?'\n':'')
   const lines=tail.split('\n');tail=lines.pop()
   for(const line of lines){
    if(!line.trim())continue
    const piece=JSON.parse(line)
    if(piece.delta==='sources')say('Pesquisando fontes na internet…')
    if(piece.delta==='visuals')say('Conferindo o texto e os recursos visuais…')
    if(piece.result)data=piece.result
   }
   if(done)break
  }
 }
 if(!data)throw Error('network')
 if(!data.skip)return data
 if(!data.reason)return normal()
 if(/\b(?:com fontes|cite as fontes|pesquise|consulte a internet|com referencias|fontes confiaveis)\b/.test(fold(info.question)))return {err:['quota','budget'].includes(data.reason)?data.reason:'web'}
 say('Preparando a explicação sem consulta externa…')
 const fallback=await normal(true)
 if(fallback?.answer&&!fallback.err)fallback.webUnavailable=true
 return fallback
}
export async function sample26(prose){
 try{
  const r=await fetch('https://kvdfnmwuxmpalsyuytwt.supabase.co/functions/v1/integro-leitura',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'sample'})})
  const {sample}=await r.json()
  if(!sample)return
  insert(prose,{v:26,images:[sample.data],items:[{...sample,title:'A Grande Esfinge de Gizé',anchor:'Esfinge'}]})
 }catch{}
}

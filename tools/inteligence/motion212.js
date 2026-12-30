// All SVG geometry is shipped with the app. The model only supplies text.
const icons={
 gear:'<g class="spin"><path d="M9.5 2h5l.6 2.7 1.6.9 2.7-.8 2.5 4.4-2 1.9v1.8l2 1.9-2.5 4.4-2.7-.8-1.6.9-.6 2.7h-5l-.6-2.7-1.6-.9-2.7.8-2.5-4.4 2-1.9v-1.8l-2-1.9 2.5-4.4 2.7.8 1.6-.9Z"/><circle cx="12" cy="12" r="3.4"/></g>',
 attach:'<path class="rock" d="M20.5 10.2 11 19.7a5.6 5.6 0 0 1-7.9-7.9L13 2a4.1 4.1 0 0 1 5.8 5.8L9 17.5a2.3 2.3 0 0 1-3.2-3.3l9-9"/>',
 chart:'<path d="M2 3v18h20"/><g stroke-width="3.2"><path class="bar" d="M7 16V9"/><path class="bar b2" d="M13 16V4"/><path class="bar b3" d="M19 16V7"/></g>',
 tutor:'<path d="M5 10.5v5l7 3 7-3v-5M22 8v7"/><path class="float" d="m2 8 10-5 10 5-10 5Z"/>',
 quiz:'<rect x="4" y="4" width="16" height="18" rx="3"/><rect x="9" y="2" width="6" height="4" rx="1.5" fill="var(--tile,#fff)"/><path class="tick" pathLength="1" d="m8 14 3 3 5-6"/>',
 lab:'<path d="M9 3h6m-5 0v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3M7 15q3-1.5 5 0t5 0"/><g class="bubble" fill="currentColor" stroke="none"><circle cx="12" cy="13" r="1.2"/><circle cx="15" cy="18" r="1.2"/><circle cx="10" cy="17" r="1"/></g>',
 calc:'<rect x="4" y="2" width="16" height="20" rx="3"/><path d="M8 6h8M8 11h.2M12 11h.2M16 11h.2M8 15h.2M12 15h.2M8 18.5h.2M12 18.5h.2"/><rect class="pulse" x="15" y="14" width="2" height="4.5" rx="1" fill="currentColor"/>',
 slides:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-4 1 4-2 4 2"/><path class="float" d="m6 13 4-4 3 2 5-5"/>',
 books:'<path d="M3 4v16h4V4ZM10 4v16"/><path class="lean" d="m13 5 4-1 4 15-4 1Z"/>',
 folder:'<path d="M2 17V6a2 2 0 0 1 2-2h6l3 3h7a2 2 0 0 1 2 2v3"/><path class="lid" d="M2 20 4 10h18l-2 10Z" fill="var(--tile,#fff)"/>',
 prefs:'<path d="M3 6h18M3 12h18M3 18h18"/><g fill="var(--tile,#fff)"><circle class="slide" cx="8" cy="6" r="2"/><circle class="slide rev" cx="16" cy="12" r="2"/><circle class="slide" cx="8" cy="18" r="2"/></g>',
 copy:'<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/><rect class="copying" x="8" y="8" width="13" height="13" rx="2.5" fill="var(--tile,#fff)"/>',
 again:'<g class="rotate"><path d="M3 4v6h6M3.5 10a8.7 8.7 0 1 1 .5 6"/></g>',
 more:'<g stroke="none" fill="currentColor"><circle class="hop" cx="4" cy="12" r="2.1"/><circle class="hop b2" cx="12" cy="12" r="2.1"/><circle class="hop b3" cx="20" cy="12" r="2.1"/></g>',
 export:'<path d="M3 16v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3"/><path class="drop" d="M12 2v13m-5-5 5 5 5-5"/>'
}
const names=['attach','chart','tutor','quiz','lab','calc','slides','books','folder','prefs']
export function moving(target,key){
 if(typeof key==='number')key=names[key]
 if(!target||!icons[key])return target
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','ii-motion ii-'+key)
 svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false')
 svg.innerHTML=icons[key]
 const prev=target.querySelector(':scope > svg')
 if(prev)prev.replaceWith(svg);else target.prepend(svg)
 return target
}
const watch=typeof IntersectionObserver==='function'?new IntersectionObserver(items=>{
 for(const item of items)item.target.classList.toggle('ii-onscreen',item.isIntersecting)
}):null
export function actionIcons(act){
 moving(act.querySelector('[data-act=copy]'),'copy')
 moving(act.querySelector('[data-act=again]'),'again')
 if(watch)watch.observe(act)
 else act.classList.add('ii-onscreen')
}
if(watch)new MutationObserver(records=>{
 for(const rec of records)for(const n of rec.removedNodes)if(n.nodeType===1&&!n.isConnected){
  if(n.classList.contains('actions'))watch.unobserve(n)
  for(const act of n.querySelectorAll('.actions'))watch.unobserve(act)
 }
}).observe(document.querySelector('#turns')||document.body,{subtree:true,childList:true})
const style=document.createElement('style')
style.textContent=`
svg.ii-motion{fill:none;stroke:currentColor;stroke-width:1.85;stroke-linecap:round;stroke-linejoin:round;flex:none;overflow:visible;pointer-events:none;width:19px;height:19px}
#studio21 .shead h2{display:flex;align-items:center;gap:10px}
#studio21 .shead .ii-gear{color:#007651;width:23px;height:23px}
#studio21 .sgrid{gap:9px}
#studio21 .sgrid button{--tile:#f5faf7;display:grid;align-content:start;align-items:center;grid-template-columns:32px 1fr;column-gap:9px;row-gap:5px;border:1px solid #d9eae2;background:var(--tile);padding:12px;min-width:0;font-size:14px;line-height:1.25;min-height:0;border-radius:15px}
#studio21 .sgrid button:hover,#studio21 .sgrid button:focus-visible{--tile:#e8f5ee;border-color:#89c5ac}
#studio21 .sgrid button.smain{--tile:#00694e;color:white;border-color:#00694e}
#studio21 .sgrid button.smain:hover{--tile:#005540}
#studio21 .sgrid small{grid-column:1/-1;margin:0;display:block;line-height:1.32}
#studio21 .sgrid .ii-motion{width:31px;height:31px;color:#007851;box-sizing:border-box;background:#dff3e9;border-radius:9px;padding:5px;stroke-width:1.85}
#studio21 .sgrid button:nth-child(4n+2) .ii-motion{color:#245ca3;background:#e1edff}
#studio21 .sgrid button:nth-child(4n+3) .ii-motion{color:#7247a0;background:#f0e6fc}
#studio21 .sgrid button:nth-child(4n+4) .ii-motion{color:#985508;background:#ffeed7}
#studio21 .sgrid button.smain .ii-motion{color:white;background:#ffffff23}
#modeRow #studioOpen{display:flex;align-items:center;gap:6px;color:#006347}
#modeRow #studioOpen .ii-motion{width:18px;height:18px}
#modeRow:has(#modelsLink:not([hidden])) #studioOpen{display:none}
.ans .actions{gap:4px;align-items:center}
.ans .actions button:has(.ii-motion){display:inline-flex;align-items:center;gap:5px;color:#465d55;font-weight:560;min-height:36px}
.ans .actions svg.ii-motion{color:#007454;width:17px;height:17px;stroke-width:1.9}
.ans .actions button:hover{background-color:#edf7f2}
@media(max-width:510px){
 #studio21 .sgrid{gap:7px}
 #studio21 .sgrid button{font-size:13px;letter-spacing:-.012em;grid-template-columns:27px 1fr;column-gap:6px;padding:10px;row-gap:6px}
 #studio21 .sgrid button .ii-motion{width:27px;height:27px;padding:4px;border-radius:8px}
 #studio21 .sgrid small{font-size:11.5px}
 .ans .actions{gap:1px;margin-inline:-4px;justify-content:flex-start}
 .ans .actions button:has(.ii-motion){gap:4px;padding:6px 6px;font-size:12px;min-height:40px}
 .ans .actions svg.ii-motion{width:16px;height:16px}
}
@media(max-width:380px){
 #studio21 .sgrid button{padding:8px;font-size:12.5px;column-gap:5px}
 #modeRow #studioOpen{padding-inline:7px;font-size:11.5px;gap:4px}
 .ans .actions button:has(.ii-motion){padding-inline:5px;gap:4px;font-size:11.5px}
}
@media(max-width:345px){
 #studio21 .sgrid button{display:flex;flex-direction:column;align-items:flex-start}
 #modeRow button{padding-inline:5px}
 .ans .actions button:has(.ii-motion){font-size:11px;padding-inline:3px;gap:3px}
 .ans .actions svg.ii-motion{width:14px;height:14px}
}
@keyframes iiSpin{to{transform:rotate(360deg)}}
@keyframes iiTurn{0%,12%{transform:rotate(0)}56%,100%{transform:rotate(-360deg)}}
@keyframes iiCopy{0%,62%,100%{transform:translate(0)}26%{transform:translate(-4px,-4px)}43%{transform:translate(1px,1px)}}
@keyframes iiDrop{0%,60%,100%{transform:translateY(0)}20%{transform:translateY(-3px)}39%{transform:translateY(2px)}}
@keyframes iiHop{0%,35%,100%{transform:translateY(0)}17%{transform:translateY(-4px)}}
@keyframes iiRock{0%,60%,100%{transform:rotate(0)}20%{transform:rotate(-15deg)}40%{transform:rotate(10deg)}}
@keyframes iiSlide{0%,100%{transform:translateX(0)}50%{transform:translateX(6px)}}
@keyframes iiSlideBack{0%,100%{transform:translateX(0)}50%{transform:translateX(-6px)}}
@keyframes iiBar{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.32)}}
@keyframes iiTick{0%,15%{stroke-dashoffset:1}50%,90%{stroke-dashoffset:0}100%{stroke-dashoffset:-1}}
@keyframes iiBubble{0%{transform:translateY(2px);opacity:0}30%,55%{opacity:1}100%{transform:translateY(-6px);opacity:0}}
@keyframes iiPulse{0%,100%{opacity:1}40%,60%{opacity:.18}}
@media(prefers-reduced-motion:no-preference){
 .ii-motion *{transform-origin:12px 12px}
 .ii-motion .spin{animation:iiSpin 9s linear infinite}
 .ii-motion .rotate{animation:iiTurn 4.2s ease-in-out infinite}
 .ii-motion .copying{animation:iiCopy 3.3s ease-in-out infinite}
 .ii-motion .drop{animation:iiDrop 3s .55s ease-in-out infinite}
 .ii-motion .hop{animation:iiHop 2.45s ease-in-out infinite}
 .ii-motion .rock{animation:iiRock 3s ease-in-out infinite}
 .ii-motion .bar,.ii-motion .lid{transform-origin:12px 17px;animation:iiBar 2.6s ease-in-out infinite}
 .ii-motion .lid{transform-origin:12px 20px}
 .ii-motion .b2{animation-delay:.18s}.ii-motion .b3{animation-delay:.36s}
 .ii-motion .tick{stroke-dasharray:1;animation:iiTick 3.1s ease-in-out infinite}
 .ii-motion .float{animation:iiHop 3.6s .5s ease-in-out infinite}
 .ii-motion .bubble{animation:iiBubble 2.4s linear infinite}
 .ii-motion .pulse{animation:iiPulse 2s ease-in-out infinite}
 .ii-motion .lean{transform-origin:19px 19px;animation:iiRock 4s ease-in-out infinite alternate}
 .ii-motion .slide{animation:iiSlide 3.5s ease-in-out infinite alternate}
 .ii-motion .rev{animation-name:iiSlideBack}
 .actions:not(.ii-onscreen) .ii-motion *{animation-play-state:paused}
}
`
document.head.append(style)

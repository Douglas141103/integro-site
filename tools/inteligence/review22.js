import {el,btn,box,row,note,notice,select,reduce,cleanup,fold} from './ui22.js'
import {sentences,focusText} from './lab22.js'
import {checks} from './math21.ts'
const labels={general:'Texto',read:'Leitura',history:'História e Geografia',ph:'Química',motion:'Física',math:'Matemática',admin:'Gestão',cell:'Biologia',code:'Programação'}
export function cinema(p,ctx){
 const lines=sentences(ctx.x.answer).flatMap(s=>{
  const out=[]
  while(s.length>240){const i=s.lastIndexOf(' ',240),n=i>100?i:240;out.push(s.slice(0,n));s=s.slice(n).trimStart()}
  return out.concat(s)
 })
 if(!lines.length)lines.push(ctx.x.answer)
 let index=0,playing=false,ended=false,timer,token=0,utter=null
 const stage=el(p,'div',null,'xcinema'),eyebrow=el(stage,'small','','xeyebrow'),line=el(stage,'div','','xline')
 const meter=el(stage,'progress');meter.max=lines.length;meter.setAttribute('aria-label','Progresso')
 const nav=row(p)
 const back=btn(nav,'Anterior',()=>seek(index-1)),play=btn(nav,'Reproduzir',()=>{if(playing)pause();else{if(ended)index=0;ended=false;playing=true;paint()}},'xprimary'),next=btn(nav,'Próxima',()=>seek(index+1))
 const slider=el(p,'input');Object.assign(slider,{type:'range',min:1,max:lines.length,value:1});slider.setAttribute('aria-label','Cena');slider.oninput=()=>seek(+slider.value-1)
 const controls=row(p)
 const speed=select(controls,'Velocidade',[[.7,'0,7×'],[1,'1×'],[1.3,'1,3×'],[1.6,'1,6×']],1)
 const synth=window.speechSynthesis
 const voice=select(controls,'Narração',[['off','Sem voz']])
 let voices=[]
 function updateVoices(){
  const prev=voice.value
  voices=synth?.getVoices().filter(v=>v.localService&&/^pt[-_]/i.test(v.lang))||[]
  voice.options.length=1
  voices.forEach((v,i)=>el(voice,'option',v.name).value=i)
  voice.value=voices[prev]?prev:'off'
  voice.disabled=!voices.length
 }
 updateVoices();synth?.addEventListener?.('voiceschanged',updateVoices)
 note(p,'A narração é opcional e depende de uma voz local em português. Sem voz compatível, as cenas avançam por tempo de leitura.')
 function cancel(){
  clearTimeout(timer);token++
  if(utter){utter.onend=utter.onerror=null;utter=null;synth?.cancel()}
 }
 function pause(){playing=false;cancel();play.textContent='Reproduzir'}
 function seek(n){ended=false;index=Math.min(lines.length-1,Math.max(0,n));paint()}
 function paint(){
  cancel()
  const serial=token,s=lines[index]
  eyebrow.textContent=labels[ctx.area]+'   /   '+(index+1)+' de '+lines.length
  meter.value=index+1;slider.value=index+1
  back.disabled=!index;next.disabled=index===lines.length-1
  play.textContent=playing?'Pausar':'Reproduzir'
  line.replaceChildren()
  const words=s.split(' '),focus=words.reduce((a,b)=>b.length>a.length?b:a,'')
  for(const word of words)el(line,word===focus&&word.length>4?'mark':'span',word+' ')
  stage.dataset.tone=/\?$/.test(s)?'question':/exemplo|imagine|suponha/i.test(s)?'example':'text'
  if(!reduce())line.animate([{opacity:.3,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:350,easing:'ease-out'})
  if(!playing)return
  const advance=()=>{if(serial!==token||!playing)return;if(index+1===lines.length){pause();ended=true;play.textContent='Recomeçar'}else seek(index+1)}
  const seconds=Math.max(2.2,words.length*.38)/+speed.value
  if(voices[voice.value]&&window.SpeechSynthesisUtterance){
   utter=new SpeechSynthesisUtterance(s);utter.voice=voices[voice.value];utter.lang=utter.voice.lang;utter.rate=+speed.value
   utter.onend=advance
   utter.onerror=()=>{if(serial===token){voice.value='off';notice(p,'A voz ficou indisponível. A leitura continua sem som.');paint()}}
   synth.speak(utter);timer=setTimeout(advance,(seconds*2+10)*1000)
  }else timer=setTimeout(advance,seconds*1000)
 }
 speed.onchange=voice.onchange=paint
 const visibility=()=>{if(document.hidden)pause()}
 document.addEventListener('visibilitychange',visibility)
 cleanup(p,()=>{pause();document.removeEventListener('visibilitychange',visibility);synth?.removeEventListener?.('voiceschanged',updateVoices)})
 paint()
}
const lenses=[
 ['Econômica','Quem paga, quem recebe e quais custos podem ficar ocultos?'],
 ['Sociológica','Como poder, desigualdade e relações entre grupos mudam o resultado?'],
 ['Pedagógica','O que muda para quem aprende e para quem ensina?'],
 ['Jurídica','Quais normas e responsabilidades se aplicam? Indique jurisdição, data e lacunas.'],
 ['Gestão escolar','Que decisões cabem à direção e quais efeitos devem ser acompanhados?'],
 ['Evidências','Quais dados verificáveis apoiam ou contradizem cada conclusão? Distinguir correlação de causa.']
]
export function perspectives(p,ctx){
 el(p,'h2','Perspectivas')
 note(p,'Selecione uma ou mais lentes. Revise a pergunta antes de enviar ao chat. A resposta usa a cota normal.')
 const grid=el(p,'div',null,'xgrid'),selected=new Set()
 for(const [t,q] of lenses){
  const b=box(grid)
  const hit=btn(b,t,self=>{
   if(selected.has(t))selected.delete(t);else selected.add(t)
   self.setAttribute('aria-pressed',String(selected.has(t)))
  })
  hit.setAttribute('aria-pressed','false');note(b,q)
 }
 function compare(all){
  const opts=lenses.filter(([t])=>all||selected.has(t))
  if(!opts.length)return notice(p,'Escolha ao menos uma perspectiva.')
  ctx.ask('','Analise “'+focusText(ctx.x).slice(0,200)+'” sob as perspectivas a seguir.\n'+opts.map(([t,q])=>t+' — '+q).join('\n')+'\nSepare fatos, interpretações e lacunas. Mostre argumentos contrários, convergências e divergências. Não invente fontes nem simule depoimentos.')
 }
 const bar=row(p)
 btn(bar,'Comparar selecionadas',()=>compare(false),'xprimary')
 btn(bar,'Usar as seis',()=>compare(true))
}
function arithmetic(raw){
 const lines=[]
 for(const s of raw.replace(/\*\*|\$|\\[\[\]()]/g,'').replace(/\\times|\\cdot/g,'×').replace(/\\div/g,'÷').split('\n').slice(0,500)){
  if(!s.includes('='))continue
  const parts=s.match(/(?:^|[:\s])([-+0-9.,×÷*%√^/() \t−]+=[-+0-9.,×÷*%√^/() \t−]+)(?=$|[.;!?]|\s+\p{L})/u)
  if(!parts)continue
  lines.push(...checks(parts[1].replace(/−/g,'-')).filter(v=>v.includes('(')))
  if(lines.length>=12)break
 }
 return lines
}
export function layout(prose){
 const issues=[]
 if(!prose?.isConnected||prose.clientWidth<10)return issues
 let prev
 for(const n of [...prose.children].slice(0,600)){
  if(!n.clientHeight)continue
  const r=n.getBoundingClientRect()
  if(prev&&prev.bottom>r.top+3&&prev.left<r.right&&prev.right>r.left)issues.push('Possível sobreposição entre blocos.')
  prev=r
  if(n.scrollWidth>n.clientWidth+3&&!['auto','scroll'].includes(getComputedStyle(n).overflowX)){
   n.classList.add('xfit22')
   if(n.scrollWidth>n.clientWidth+3)issues.push('Bloco largo protegido por rolagem horizontal.')
  }
  if(n.scrollHeight>n.clientHeight+4&&getComputedStyle(n).overflowY==='hidden')issues.push('Possível corte em altura.')
 }
 if(prose.querySelector('.invalidMath'))issues.push('Existe fórmula que precisa de revisão.')
 if(prose.querySelector('img')&&[...prose.querySelectorAll('img')].some(n=>n.complete&&!n.naturalWidth))issues.push('Imagem não carregada.')
 return [...new Set(issues)]
}
export function audit(ctx){
 const {x,prose}=ctx,raw=x.answer||'',q=x.question||'',calc=arithmetic(raw)
 const alerts=calc.filter(t=>t.includes('diverge'))
 if(x.partial||/^(?:\s*\x60{3})/m.test(raw)&&(raw.match(/^\s*\x60{3}/gm)||[]).length%2===1)alerts.push('Resposta possivelmente interrompida.')
 const qty=fold(q).match(/\b(\d{1,3})\s+(questoes|exercicios|exemplos|itens)\b/)
 if(qty){
  const numbers=[...fold(raw).matchAll(/^\s*(?:#{1,5} *)?(?:\*\*)?(?:(?:questao|exercicio|exemplo|item)\s+)?(\d+)(?:[.°): \-]|$|\*)/gm)].map(m=>+m[1])
  const count=new Set(numbers.filter(i=>i>=1&&i<=+qty[1])).size
  if(count<+qty[1])alerts.push('Pedido de '+qty[1]+' '+qty[2]+'. A revisão identificou '+count+' números de item. Confira a quantidade.')
 }
 if(/\bgabarito\b/.test(fold(q))&&!/\b(?:sem|nao inclua) (?:o )?gabarito/.test(fold(q))&&!/gabarito|respostas? (?:corretas?|comentadas?)/i.test(raw))alerts.push('O pedido menciona gabarito. Confira se ele está incluído.')
 const urls=new Set(raw.match(/https?:\/\/[^\s)]+/g)||[])
 if(/fontes? (?:oficiais|confiaveis)|com links|com referencias/i.test(fold(q))&&!urls.size)alerts.push('Não encontrei links para conferir as fontes.')
 return {calc,alerts,urls:urls.size,prose}
}
export function inspection(p,ctx){
 const {calc,alerts,urls,prose}=ctx.report
 const visual=[...new Set([...(ctx.report.issues||[]),...layout(prose)])]
 el(p,'h2','Conferência da resposta')
 note(p,'Conferência local do pedido, do texto e da tela. Os links são contados sem consultar os sites. Fatos, argumentos e resultados de IA podem exigir uma segunda revisão.')
 const notes=[
  ['Interpretação',focusText(ctx.x)],
  ['Planejamento','Área sugerida pelo texto · '+labels[ctx.area]+'. Em Explorar você pode mudar de área.'],
  ['Produção',ctx.x.answer.length.toLocaleString('pt-BR')+' caracteres, '+urls+' links detectados.'],
  ['Verificação',calc.join('\n')||'Nenhuma igualdade aritmética simples reconhecida para recalcular.'],
  ['Apresentação',prose.querySelectorAll('table,.r-frame,.formula,pre,svg').length+' elementos entre tabelas, quadros, fórmulas, códigos e gráficos.'],
  ['Inspeção visual',visual.join('\n')||'Nenhum corte ou cruzamento detectado entre os blocos visíveis nesta largura.'],
  ['Revisão',alerts.join('\n')||'Nenhum alerta nas regras locais de completude e consistência.'],
  ['Entrega',ctx.x.partial?'Texto parcial. Peça a continuação.':'Resposta disponível para copiar e revisar.']
 ]
 notes.forEach(([title,body],i)=>{
  const b=box(p)
  el(b,'small','0'+(i+1)+'  /  '+title,'xeyebrow')
  el(b,'p',body,(i===5&&visual.length||i===6&&alerts.length)?'xresult xwarn':'')
 })
 btn(row(p),'Preparar revisão no chat',()=>ctx.ask('','Revise a resposta ao pedido “'+focusText(ctx.x).slice(0,250)+'”. Confira cálculos, omissões, fontes e afirmações incertas. Explique as correções e entregue uma versão corrigida. '+alerts.concat(visual).join(' ').slice(0,350)),'xprimary')
}

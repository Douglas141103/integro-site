import {el,btn,box,row,note,select,field,fold,fmt,plotArea,reduce,cleanup} from './ui22.js'
import {flight} from './engine22.js'
import {lab} from './labs21.js'
import globe from 'world-atlas/countries-110m.json'
import {feature} from 'topojson-client'
import {geoNaturalEarth1,geoPath} from 'd3-geo'

const labels={motion:'Física · lançamento',math:'Matemática · parábola',ph:'Química · diluição',cell:'Biologia · célula 3D',history:'História e Geografia',admin:'Gestão · painel',code:'Programação · editor',read:'Literatura · leitura',general:'Explorar o texto'}
const areas=[
 ['code',/\b(?:python|javascript|typescript|programacao|html|css|algoritmo|debug|codigo fonte|sql)\b|[\x60]{3}(?:js|ts|java|cpp|py|go|rust|c#)/],
 ['motion',/\bfisica\b|lancamento (?:obliquo|de (?:um |uma )?(?:bola|projetil))|trajetoria (?:da bola|parabolica)|gravidade|resistencia do ar|velocidade (?:inicial|do lancamento)|projetil|movimento obliquo/],
 ['math',/equac|parabola|matematica|segundo grau|quadratic|coeficiente|funcao|algebra|polinomio|raizes|2[°º] grau/],
 ['ph',/\bph\b|diluic|quimica|solucao aquosa|acido|concentracao molar/],
 ['cell',/biologia|celul|citoplasma|organela|mitocondria|ribossomo|membrana plasmatica|genetica/],
 ['history',/historia|geografia|feudal|revoluc|imperio|guerra|independencia|reino|coloniza|regiao|idades? media|territorio|mapa |continente|monroe|iluminismo|seculo /],
 ['admin',/gestao|administracao|orcamento|custos?|despesas?|receita|financeir|faturamento|mensalidade|investimento|negocio|lucro/],
 ['read',/literatura|poema|romance|conto|narrativa|leitura|cronica|poesia/]
]
export function area(x){
 for(const src of [x?.question,x?.answer?.slice(0,900)]){
  const t=fold(src)
  for(const [key,re] of areas)if(re.test(t))return key
 }
 return 'general'
}
export function sentences(s){
 return String(s||'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/^#+\s+|[*_\x60$]/gm,'').split(/\n+|(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/u).map(t=>t.trim().replace(/^[-•>]\s*/,'')).filter(t=>t.length>=3)
}
export function focusText(x){return (x?.question||'o assunto anterior').slice(0,480)}
function ranges(p,config,paint){
 const getters=config.map(([key,min,max,step,value])=>{
  const l=el(p,'label'),name=el(l,'span'),input=el(l,'input')
  Object.assign(input,{type:'range',min,max,step,value,oninput:()=>redraw()})
  input.setAttribute('aria-label',key)
  return ()=>{name.textContent=key+' · '+fmt(+input.value);return +input.value}
 })
 function redraw(){paint(...getters.map(get=>get()))}
 redraw()
}
function trajectory(p){
 el(p,'h3','Até onde vai a bola?')
 const stage=box(p),meters=row(stage),{c,canvas,w,h}=plotArea(stage,'Altura em função da distância horizontal em metros',520,242)
 let ref,now,raf=0
 const stat=el(stage,'p',null,'xnote'),bar=row(stage)
 function draw(progress=1){
  const peak=Math.max(now.peak,ref?.peak||0,.1),range=Math.max(now.range,ref?.range||0,.1)
  c.fillStyle='#edf6f2';c.fillRect(0,0,w,h)
  const x=n=>47+(w-70)*n/range,y=n=>h-33-(h-60)*n/peak
  c.font='13px system-ui';c.fillStyle='#38594f';c.lineWidth=1
  for(let i=0;i<5;i++){
   const a=i/4
   c.strokeStyle='#c9dfd6';c.beginPath();c.moveTo(47,y(a*peak));c.lineTo(w-21,y(a*peak));c.stroke()
   c.textAlign='right';c.fillText(fmt(peak*a),40,y(a*peak)+4,38)
   c.textAlign='center';c.fillText(fmt(range*a),x(a*range),h-12,45)
  }
  function trace(obj,color,portion){
   c.strokeStyle=color;c.lineWidth=3;c.beginPath()
   const n=Math.floor((obj.points.length-1)*portion)
   for(let i=0;i<=n;i++){const [a,b]=obj.points[i];c.lineTo(x(a),y(b))}
   c.stroke();c.beginPath();c.arc(x(obj.points[n][0]),y(obj.points[n][1]),6,0,2*Math.PI);c.fillStyle=color;c.fill()
  }
  if(ref){c.setLineDash([6,5]);trace(ref,'#8061b6',1);c.setLineDash([])}
  trace(now,'#007357',progress)
 }
 btn(bar,'Fixar para comparar',()=>{ref=now;paint(now)},'xprimary')
 btn(bar,'Limpar comparação',()=>{ref=null;paint(now)})
 if(!reduce())btn(bar,'Lançar',()=>{
  cancelAnimationFrame(raf);const start=performance.now()
  function frame(t){if(!p.isConnected)return;const u=Math.max(0,Math.min(1,(t-start)/2100));draw(u);if(u<1)raf=requestAnimationFrame(frame)}
  raf=requestAnimationFrame(frame)
 })
 cleanup(p,()=>cancelAnimationFrame(raf))
 function paint(data){
  cancelAnimationFrame(raf);now=data;meters.replaceChildren()
  for(const [k,t,u] of [['range','Alcance','m'],['peak','Altura','m'],['duration','Voo','s']])el(el(meters,'div',t,'xmetric'),'strong',fmt(now[k])+' '+u,'xkey')
  canvas.setAttribute('aria-label','Alcance de '+fmt(now.range)+' m e altura máxima de '+fmt(now.peak)+' m.')
  stat.textContent='Horizontal · distância (m)   /   Vertical · altura (m)'+(ref?'\nVioleta · referência de '+fmt(ref.range)+' m. Variação de alcance de '+fmt(now.range-ref.range)+' m.':'')
  draw()
 }
 ranges(el(p,'div',null,'xgrid'),[['Velocidade inicial (m/s)',1,60,1,20],['Ângulo (°)',1,89,1,45],['Gravidade (m/s²)',1,25,.01,9.81],['Resistência linear (1/s)',0,1,.01,0],['Altura inicial (m)',0,60,.5,0]],(...v)=>paint(flight(...v)))
 note(p,'Modelo com gravidade constante e arrasto proporcional à velocidade, sem vento. A animação comprime o tempo. Compare gravidade de 9,81 com 1,62 m/s².')
}
function budget(p){
 el(p,'h3','E se o número de alunos mudar?')
 note(p,'Exemplo mensal editável. O cálculo considera apenas os valores abaixo.')
 const metrics=row(p),grid=el(p,'div',null,'xgrid')
 const fields=['Alunos','Mensalidade (R$)','Custo fixo (R$)','Custo por aluno (R$)'].map((t,i)=>field(grid,t,[40,150,4100,20][i],'number'))
 const insight=el(p,'p',null,'xresult')
 const money=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
 function update(){
  metrics.replaceChildren()
  const [n,m,f,c]=fields.map(t=>+t.value)
  if(fields.some(t=>!t.value||+t.value<0||+t.value>1e8)||!Number.isInteger(n)){insight.textContent='Use valores não negativos e um número inteiro de alunos.';return}
  for(const [t,v] of [['Receita',n*m],['Custo',f+n*c],['Saldo',n*(m-c)-f]])el(el(metrics,'div',t,'xmetric'),'strong',money(v),'xkey')
  insight.textContent=m>c?'Para cobrir os custos, são necessários pelo menos '+Math.ceil(f/(m-c))+' alunos.':'A mensalidade não cobre mais que o custo variável. Confira os valores.'
 }
 fields.forEach(x=>x.oninput=update);update()
}
function cell(p){
 el(p,'h3','Por dentro de uma célula animal')
 note(p,'Modelo didático em perspectiva. Gire a célula e selecione uma estrutura. As proporções e cores são ilustrativas.')
 const parts=[['Núcleo','Contém a maior parte do DNA da célula.',-23,0,15,46,40,40,'#8054ba'],['Mitocôndria','Participa da produção de ATP pela respiração celular.',64,-10,28,29,12,13,'#d57531'],['Lisossomo','Participa da digestão de materiais celulares.',-55,-43,-22,14,14,14,'#3178be'],['Centríolo','Integra o centrossomo em muitas células animais.',20,50,-36,11,23,10,'#088967'],['Membrana','Delimita a célula e regula trocas com o meio.',0,0,0,118,94,107,'#0b8473']]
 const {c}=plotArea(p,'Célula 3D com núcleo, mitocôndria, lisossomo, centríolo e membrana',480,296)
 let angle=0,tilt=0
 const which=select(p,'Estrutura',parts.map(([n],i)=>[i,n])),caption=el(p,'p',null,'xresult')
 function project(x,y,z){
  const a=angle*Math.PI/180,b=tilt*Math.PI/180
  const u=x*Math.cos(a)+z*Math.sin(a),v=-x*Math.sin(a)+z*Math.cos(a)
  const depth=v*Math.cos(b)+y*Math.sin(b),pers=420/(420-depth)
  return [240+u*pers,145+(y*Math.cos(b)-v*Math.sin(b))*pers,depth]
 }
 function draw(){
  c.clearRect(0,0,480,296)
  const list=[]
  parts.forEach(([name,info,x,y,z,rx,ry,rz,col],id)=>{
   const point=(a,b)=>project(x+rx*Math.cos(a)*Math.sin(b),y+ry*Math.cos(b),z+rz*Math.sin(a)*Math.sin(b))
   const inc=Math.PI/14
   for(let j=0;j<28;j++)for(let k=0;k<14;k++){
    const a=j*inc,b=k*inc
    const vs=[point(a,b),point(a+inc,b),point(a+inc,b+inc),point(a,b+inc)]
    list.push({vs,col,id,z:vs.reduce((t,v)=>t+v[2],0)/4})
   }
  })
  for(const {vs,col,id,z} of list.sort((a,b)=>(a.id===+which.value)-(b.id===+which.value)||a.z-b.z)){
   c.beginPath();for(const [x,y] of vs)c.lineTo(x,y);c.closePath()
   c.fillStyle=col;c.strokeStyle=col
   c.globalAlpha=id===4?.035:id===+which.value?.99:.28;c.fill()
   c.globalAlpha=id===4?.09:id===+which.value?.30:.12;c.stroke()
   if(id!==4){c.globalAlpha=Math.min(.4,Math.max(0,(z+100)/580));c.fillStyle='white';c.fill()}
  }
  c.globalAlpha=1
  const [name,info,x,y,z]=parts[+which.value],[u,v]=+which.value===4?project(118,0,0):project(x,y,z)
  c.strokeStyle='#123a39';c.lineWidth=1.6;c.beginPath();c.moveTo(110,26);c.lineTo(u,v);c.stroke();c.fillStyle='#083b32';c.beginPath();c.arc(u,v,4,0,2*Math.PI);c.fill()
  c.font='bold 16px system-ui';c.fillText(name,12,23)
  caption.textContent=info
 }
 which.onchange=draw
 ranges(row(p),[['Rotação (°)',-180,180,1,0],['Inclinação (°)',-90,90,1,0]],(a,b)=>{angle=a;tilt=b;draw()})
}
const places=[
 ['Brasil','brasil|manaus|amazonas|rio de janeiro|sao paulo',-52,-10],['França','franca|francesa|paris|bastilha|napoleao',2,47],['Portugal','portugal|lisboa|portugueses',-8,39],['Reino Unido','inglaterra|londres|reino unido|gra.bretanha',-2,53],['Estados Unidos','estados unidos|eua|washington|norte.americana',-99,38],['Rússia','russia|moscou|sovietica',85,58],['Alemanha','alemanha|berlim|alemaes',10,51],['Itália','italia|roma|romano',12,42],['China','china|pequim|chinesa',103,35],['Japão','japao|toquio',138,36],['Egito','egito|nilo',30,26],['Grécia','grecia|atenas',22,39],['Espanha','espanha|madri',-4,40],['Índia','india|indiana',79,22],['México','mexico',-102,23],['Argentina','argentina',-65,-34],['África','africa|africano',21,3],['Europa','europa|europeia|feudalismo',12,50],['América do Sul','america do sul|america latina',-61,-16],['Ásia','asia|asiatico',92,42]]
function history(p,ctx){
 const all=sentences(ctx.x?.answer),s=fold(focusText(ctx.x)+' '+all.join(' '))
 const sites=places.filter(v=>new RegExp('\\b(?:'+v[1]+')\\b').test(s))
 const map=box(p)
 el(map,'h3','Localização de referência')
 const {c,w,h}=plotArea(map,'Mapa com limites atuais. '+sites.map(t=>t[0]).join(', '),580,290)
 const proj=geoNaturalEarth1().fitExtent([[8,8],[w-8,h-8]],{type:'Sphere'}),path=geoPath(proj,c)
 const land=feature(globe,globe.objects.countries)
 function show(site){
  c.clearRect(0,0,w,h);c.fillStyle='#daebf4';c.beginPath();path({type:'Sphere'});c.fill()
  c.fillStyle='#77ad9b';c.strokeStyle='white';c.lineWidth=.55;c.beginPath();path(land);c.fill();c.stroke()
  for(const v of [...sites,...(site?[site]:[])]){
   const [x,y]=proj(v.slice(2))
   c.beginPath();c.arc(x,y,site===v?7:4,0,2*Math.PI);c.fillStyle=site===v?'#c44b25':'#27437e';c.fill();c.lineWidth=1.7;c.stroke()
  }
 }
 const where=select(map,'Destacar no mapa',[...new Set([...sites,...places])].map(v=>[places.indexOf(v),v[0]]),places.indexOf(sites[0]||places[0]))
 where.onchange=()=>show(places[+where.value]);where.onchange()
 note(map,'Limites contemporâneos de referência, sem reconstrução de fronteiras históricas. '+(sites.length?'Associações pelo texto · '+sites.map(v=>v[0]).join(', ')+'.':'Selecione uma região para explorar.')+' Base Natural Earth.')
 const re=/\b(?:1\d{3}|20\d{2})\b/g
 const years=new Map()
 for(const line of all){
  for(const y of line.match(re)||[]){if(!years.has(y))years.set(y,line)}
 }
 if(years.size){
  const b=box(p);el(b,'h3','Linha do tempo')
  note(b,'Datas possíveis encontradas na resposta. Selecione um ano para recuperar o trecho.')
  const bar=row(b),detail=el(b,'p',null,'xresult')
  for(const y of [...years.keys()].sort().slice(0,45)){
   const hit=btn(bar,y,button=>{for(const e of bar.children)e.setAttribute('aria-pressed',String(e===button));detail.textContent=years.get(y)})
   if(bar.children.length===1)hit.click()
  }
 }
 for(const [label,re,prompt] of [['Personagens e grupos',/rei |rainha|lider|presidente|burguesia|clero|nobreza|campones|trabalhador|general |imperador|povo |personage|atores |napoleao|robespierre/,'Identifique os personagens e grupos sociais, seus interesses e suas decisões.'],['Causas e consequências',/causa|motivo|consequ|resultou|provocou|impacto|levou |por isso|devido|efeito/,'Mostre as causas, os acontecimentos e suas consequências em ordem temporal.']]){
  const b=box(p);el(b,'h3',label)
  for(const line of all.filter(t=>t.length>22&&re.test(fold(t))).slice(0,5))el(b,'p',line)
  btn(row(b),'Aprofundar no chat',()=>ctx.ask('',prompt+' Tema: '+focusText(ctx.x)))
 }
}
function editor(p,ctx){
 const raw=ctx.x?.answer||'',m=raw.match(/\x60{3}[^\n]*\n([\s\S]*?)\x60{3}/)
 el(p,'h3','Editor de código')
 const f=field(p,'Trecho para revisão',m?.[1]||raw,'area',60000)
 f.className='xcode';f.spellcheck=false
 const stats=note(p,'')
 f.oninput=()=>stats.textContent=f.value.split('\n').length+' linhas · '+f.value.length+' caracteres. O editor não executa o código.'
 f.oninput()
 btn(row(p),'Revisar no chat',()=>ctx.ask('','Revise este código como texto. Identifique problemas e sugira testes.\n\n'+f.value))
}
export function labs22(p,ctx){
 const picker=select(p,'Área de exploração',Object.entries(labels),ctx.area)
 const body=el(p)
 function show(){
  body.dispatchEvent(new Event('xpstop'));body.replaceChildren()
  switch(picker.value){
   case 'motion':trajectory(body);break
   case 'math':case 'ph':lab(body,picker.value);break
   case 'history':history(body,ctx);break
   case 'cell':cell(body);break
   case 'code':editor(body,ctx);break
   case 'admin':budget(body);break
   case 'read':btn(row(body),'Iniciar leitura em cenas',()=>ctx.go('cinema'),'xprimary');break
   default:{
    const lines=sentences(ctx.x?.answer).slice(0,35)
    if(!lines.length){note(body,'Escolha uma área para abrir o simulador ou faça uma pergunta no chat.');break}
    el(body,'h3','Explore uma ideia por vez')
    for(const line of lines.slice(0,8)){
     const part=el(body,'details',null,'xcard')
     el(part,'summary',line.length>90?line.slice(0,88)+'…':line)
     el(part,'p',line)
     btn(row(part),'Explicar com exemplo',()=>ctx.ask('tutor','Explique este trecho em um exemplo diferente. '+line))
    }
   }
  }
 }
 picker.onchange=show;show();cleanup(p,()=>body.dispatchEvent(new Event('xpstop')))
}
export function whatIf(p,ctx){
 const primary=['motion','math','ph','admin'].includes(ctx.area)
 if(primary)labs22(p,ctx)
 const b=box(p)
 el(b,'h3','Mude uma condição')
 const f=field(b,'E se…','','area',560)
 f.placeholder=ctx.area==='history'?'o desfecho do evento tivesse sido diferente?':'uma das condições iniciais mudasse?'
 btn(row(b),'Comparar no chat',()=>{if(!f.value.trim())return f.focus();ctx.ask('','Sobre “'+focusText(ctx.x)+'”, e se '+f.value.trim()+'? Compare o cenário original com essa hipótese. Separe fatos, pressupostos e efeitos possíveis. Não apresente a hipótese como fato.')},'xprimary')
 note(b,'O chat prepara uma nova análise quando você enviar. Os controles do simulador usam valores de exemplo editáveis.')
 if(!primary)btn(row(p),'Abrir simulador de Física',()=>{ctx.area='motion';ctx.go('explore')})
}

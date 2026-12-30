import {fmt,stats,number,describe} from './files21.js'
import {calculate} from './math21.ts'
export function node(p,tag,text,cls){
 const e=document.createElement(tag)
 if(cls)e.className=cls
 if(text!=null)e.textContent=text
 p.append(e);return e
}
export function button(p,label,click,cls='sbtn'){
 const e=node(p,'button',label,cls);e.type='button'
 e.onclick=async ev=>{
  ev.preventDefault();ev.stopPropagation()
  try{await click(e)}catch(err){node(p,'p',err.message||'Tente novamente.','snotice')}
 }
 return e
}
export function select(p,title,items,value){
 const field=node(node(p,'label',title),'select')
 for(const [key,title] of items){node(field,'option',title).value=key}
 if(value!==undefined)field.value=value
 return field
}
function plot(p,points,bars=false,zero=true){
 const canvas=node(p,'canvas',null,'sgraph')
 canvas.width=950;canvas.height=460
 const c=canvas.getContext('2d')
 c.scale(2,2);c.font='15px Arial';c.lineWidth=1
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
 let a=Math.min(...xs),b=Math.max(...xs),lo=Math.min(...ys),hi=Math.max(...ys)
 if(zero){lo=Math.min(lo,0);hi=Math.max(hi,0)}
 if(lo===hi)hi=lo+1
 if(b===a)b=a+1
 const w=380/(b-a+(bars?1:0)),x=i=>72+w*(i-a+(bars?.5:0)),y=j=>197-173*(j-lo)/(hi-lo)
 c.fillStyle='#31534c';c.textAlign='right'
 for(let i=0;i<=4;i++){
  const m=lo+i*(hi-lo)/4
  c.fillText(fmt(+m.toPrecision(4)),66,y(m)+4,62);c.fillStyle='#dbe9e4';c.fillRect(72,y(m),380,1);c.fillStyle='#31534c'
 }
 c.textAlign='center'
 const steps=bars?Math.min(4,points.length-1):4
 for(let i=0;i<=steps;i++){
  const v=bars?Math.round(a+i*(b-a)/(steps||1)):a+i*(b-a)/4
  c.fillText(fmt(+v.toPrecision(3)),x(v),218,54)
 }
 if(lo<=0&&hi>=0)c.fillRect(72,y(0),380,1)
 if(a<=0&&b>=0)c.fillRect(x(0),24,1,173)
 c.lineWidth=3;c.strokeStyle='#007a55';c.fillStyle='#008c65';c.beginPath()
 points.forEach(([u,v],i)=>{
  if(bars)c.fillRect(x(u)-w*.34,y(0),Math.max(1,w*.68),y(v)-y(0))
  else if(i)c.lineTo(x(u),y(v));else c.moveTo(x(u),y(v))
 })
 c.stroke()
}
export function analysis(p,tables,attach){
 if(!tables.length){node(p,'p','Adicione uma planilha XLSX, CSV ou TSV com títulos na primeira linha.');button(p,'Adicionar arquivos',attach);return}
 const source=select(p,'Tabela',tables.map((x,i)=>[i,x.title])),body=node(p,'div')
 function choose(){
  body.replaceChildren()
  const rows=tables[source.value].rows,cols=rows[0].map((h,i)=>[i,h||'Coluna '+(i+1)])
  const k=cols.find(([i])=>rows.slice(1).some(r=>Number.isFinite(number(r[i]))))
  if(!k)return node(body,'p','Não há valores numéricos para analisar.')
  const measure=select(body,'Valores',cols,k[0]),label=select(body,'Rótulos',cols,0),style=select(body,'Visualização',[['bar','Barras'],['line','Linha'],['table','Tabela']])
  const holder=node(body,'div')
  let page=0
  function paint(){
   holder.replaceChildren()
   const c=measure.value,s=stats(rows,c)
   if(!s)return node(holder,'p','Selecione uma coluna numérica.')
   node(holder,'div',describe(s),'snotice')
   const data=rows.slice(1).map((r,i)=>[i+1,number(r[c]),r[label.value]]).filter(r=>Number.isFinite(r[1]))
   const slice=data.slice(page*30,page*30+30)
   if(style.value!=='table')plot(holder,slice,style.value==='bar')
   const nav=node(holder,'div',null,'srow')
   button(nav,'Anterior',()=>{page--;paint()}).disabled=!page
   node(nav,'small',(page+1)+' / '+Math.ceil(data.length/30))
   button(nav,'Próxima',()=>{page++;paint()}).disabled=page*30+30>=data.length
   const table=node(holder,'table')
   for(const row of [['Nº',rows[0][label.value],rows[0][c]],...slice.map(([n,v,l])=>[n,l,fmt(v)])]){
    const tr=node(table,'tr');for(const v of row)node(tr,'td',v)
   }
  }
  measure.onchange=label.onchange=style.onchange=()=>{page=0;paint()};paint()
 }
 source.onchange=choose;choose()
}
export function lab(p,initial='math'){
 const mode=select(p,'Experimento',[['math','Matemática · função quadrática'],['motion','Física · lançamento oblíquo'],['ph','Química · diluição de HCl'],['calc','Calculadora']],initial)
 const body=node(p,'div')
 function show(){
  const key=mode.value
  body.replaceChildren()
  if(key==='calc'){
   const f=node(node(body,'label','Expressão'),'input')
   f.value='(7 + 1) ÷ 2'
   const result=node(body,'div',null,'snotice')
   f.oninput=()=>{try{result.textContent='Resultado = '+String(calculate(f.value)).replace('.',',')}catch(e){result.textContent=e.message}}
   f.oninput();node(body,'p','Operações + − × ÷ ^, parênteses, π, raiz e %. Exemplo de porcentagem, 250 × 15%.');return
  }
  const configs={math:[['a',-5,5,1,1],['b',-12,12,1,-7],['c',-20,20,1,12]],motion:[['Velocidade inicial (m/s)',1,50,1,20],['Ângulo (°)',1,89,1,45]],ph:[['HCl inicial (mmol/L)',1,100,1,10],['Volume inicial (mL)',5,100,5,50],['Água adicionada (mL)',0,1000,5,100]]}
  const result=node(body,'div')
  const inputs=configs[key].map(([name,min,max,step,value])=>{
   const lab=node(body,'label'),title=node(lab,'span'),slider=node(lab,'input')
   Object.assign(slider,{type:'range',min,max,step,value,oninput:paint})
   return ()=>{title.textContent=name+' = '+slider.value;return +slider.value}
  })
  function paint(){
   result.replaceChildren()
   const [a,b,c]=inputs.map(f=>f())
   let note='',caption='',f,l=0,r
   if(key==='math'){
    f=x=>a*x*x+b*x+c
    const h=a?-b/(2*a):0,d=b*b-4*a*c
    const roots=a?d<0?[]:d===0?[h]:[h-Math.sqrt(d)/(2*a),h+Math.sqrt(d)/(2*a)]:b?[-c/b]:[]
    l=Math.min(-2,h-3,...roots.map(x=>x-2));r=Math.max(6,h+3,...roots.map(x=>x+2))
    note='y = '+a+'x² '+(b<0?'− ':'+ ')+Math.abs(b)+'x '+(c<0?'− ':'+ ')+Math.abs(c)+'\n'+(roots.length?'Zeros em '+roots.map(fmt).join(' e '):!a&&!b&&!c?'Todo x é raiz.':'Sem raiz real.')+(a?'\nVértice ('+fmt(h)+'; '+fmt(f(h))+')':'\nO termo quadrático foi eliminado.')
    caption='Eixo horizontal x · Eixo vertical y. Altere a para inverter a concavidade.'
   }else if(key==='motion'){
    const t=b*Math.PI/180,v=a*Math.cos(t),u=a*Math.sin(t),g=9.81
    r=2*v*u/g;f=x=>Math.max(0,x*u/v-g*(x/v)**2/2)
    note='Alcance '+fmt(r)+' m · Altura máxima '+fmt(f(r/2))+' m · Voo '+fmt(2*u/g)+' s'
    caption='Distância × altura em metros. Sem resistência do ar, com partida e chegada no solo. Compare 30° e 60°.'
   }else{
    r=1000;f=x=>-Math.log10(a*b/(1000*(b+x)))
    note='pH ≈ '+fmt(f(c))+' · Volume final '+(b+c)+' mL · Concentração '+fmt(a*b/(b+c))+' mmol/L'
    caption='Água adicionada (mL) × pH. Modelo ideal de ácido forte diluído, com dissociação completa. Quanto mais água, menor a concentração.'
   }
   node(result,'div',note,'snotice')
   plot(result,Array.from({length:201},(_,i)=>{const x=l+i*(r-l)/200;return [x,f(x)]}),false,key!=='ph')
   node(result,'small',caption)
  }
  paint()
 }
 mode.onchange=show;show()
}

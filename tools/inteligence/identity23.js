import {el,fold} from './ui22.js'
export const colors=[['Floresta','#00674e','#ddf5ec','#138661'],['Oceano','#1754a3','#e4f0ff','#3485c1'],['Íris','#6641a7','#f0eaff','#8863d3'],['Pôr do sol','#a74023','#ffeadf','#d46438'],['Petróleo','#11606d','#def3f4','#20929b'],['Amora','#99335f','#ffe6f1','#ca5982']]
const icons={
 grade:['Horários','M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3M7 3v4m10-4v4M3 10h18','M7 14h2m4 0h4M7 17h4',0],
 estoque:['Estoque','M3 7l9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5m-9 5v10','M8 5l9 5v4',1],
 media:['Educação','M2 9l10-5 10 5-10 5L2 9Zm4 3v5q6 5 12 0v-5','M22 9v8m-2 1h3',2],
 caixa:['Finanças','M3 8v11q0 2 2 2h14q2 0 2-2V9q0-2-2-2H5q-3 0-1-2l12-3 1 5','M21 12h-5a2 2 0 0 0 0 4h5',0],
 ciencia:['Ciências','M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3','M7 15q3-2 6 0t5 0M12 18h.1',4],
 calc:['Cálculo','M6 2h12q2 0 2 2v16q0 2-2 2H6q-2 0-2-2V4q0-2 2-2ZM8 7h8M8 12h.1m4 0h.1M8 17h.1m4 0h.1','M16 12v5',1],
 livros:['Leitura','M4 4h4v16H4ZM11 4v16','M14 5l4-1 3 15-4 1Z',2],
 presenca:['Presença','M15 20v-1a6 5 0 0 0-12 0v1M9 4a4 4 0 1 1-.1 0Z','M15 11l2 2 5-5',4],
 vendas:['Vendas','M2 4h3l3 12h10l3-9H6M9 20h.2m8 0h.2','M11 10h5',3],
 lista:['Tarefas','M9 5H6q-2 0-2 2v13q0 1 2 1h12q2 0 2-2V7q0-2-2-2h-3M9 3h6v4H9Z','M8 14l3 3 5-6',3],
 saude:['Saúde','M12 21C3 15 0 9 4 5q4-3 8 2 4-5 8-2 5 5-8 16Z','M9 12h6m-3-3v6',5],
 grafico:['Indicadores','M3 3v18h18','M7 16v-4m5 4V6m5 10V9',4],
 cards:['Cartões','M3 6l13-3 1 3M7 20l-3 1L1 9','M8 9h13v11H8Zm4 4h5m-5 3h3',2],
 musica:['Música','M8 16V5l12-3v12M8 9l12-3','M8 16q-6-1-6 3c0 4 6 3 6-1Zm12-2q-6-1-6 3c0 4 6 3 6-1Z',5],
 apps:['Apps','M3 3h7v7H3ZM3 14h7v7H3ZM14 14h7v7h-7Z','M17.5 2v9m-4.5-4.5h9',0]
}
export const choices=Object.entries(icons).map(([k,v])=>[k,v[0]])
const topics=[['grade',/horario|grade escolar/],['estoque',/estoque|inventario|almoxarif/],['presenca',/presenca|frequencia|chamada|m[aá]tricul/],['vendas',/venda|pedid[o]s? de |cantina|loja|produto/],['caixa',/financ|gasto|caixa|receita|despesa|orcamento|dinheiro|custo/],['media',/nota|boletim|avaliac|media |escolar/],['livros',/leitura|livros?|biblioteca/],['ciencia',/quimica|fisica|laboratorio|ciencia/],['musica',/music|violao|canto/],['saude',/saude|treino|nutri|exercicio fisico/],['grafico',/grafico|analise|relatorio/]]
export function identify(d,q=''){
 const base={agenda:'grade',calculadora:'calc',registros:'grafico',tarefas:'lista',jogo:'cards'}[d.tipo]||'apps'
 const find=t=>topics.find(([,re])=>re.test(fold(t)))?.[0]
 const def=d.tipo==='agenda'?'grade':find(q)||find(d.titulo)||find(d.descricao)||base
 const symbol=Object.hasOwn(icons,d.symbol)?d.symbol:def
 const tint=Number.isInteger(d.tint)&&colors[d.tint]?d.tint:icons[symbol][3]
 return {symbol,tint,compact:d.compact===true}
}
export function mark(p,key='apps',tint,size=44){
 const [,body,detail,idx]=icons[key]||icons.apps
 const [,a,,b]=colors[tint]||colors[idx]
 const tag=el(p,'span',null,'aMark')
 tag.setAttribute('aria-hidden','true')
 tag.style.cssText='--a:'+a+';--b:'+b+';--sz:'+size+'px'
 // Only paths authored here are used as markup.
 tag.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+body+'"/><path class="aDetail" stroke-width="2.4" d="'+detail+'"/></svg>'
 return tag
}
export function iconData(d){
 const {symbol,tint}=identify(d),[,body,detail]=icons[symbol]
 const [,a,,b]=colors[tint],c=document.createElement('canvas')
 c.width=c.height=192
 const g=c.getContext('2d'),grad=g.createLinearGradient(0,192,174,0)
 grad.addColorStop(0,a);grad.addColorStop(1,b)
 g.fillStyle=grad;g.fillRect(0,0,192,192);g.translate(36,36);g.scale(5,5)
 g.lineJoin=g.lineCap='round';g.strokeStyle='white';g.lineWidth=1.85;g.stroke(new Path2D(body))
 g.lineWidth=2.4;g.stroke(new Path2D(detail))
 return c.toDataURL()
}


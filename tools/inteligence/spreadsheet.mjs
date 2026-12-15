// The document travels with the answer. Only support the local arithmetic the
// generator is instructed to produce. No dynamic evaluation or external links.
const aliases = {
  SOMA:'SUM', SUMME:'SUM', SUMA:'SUM', MEDIA:'AVERAGE', PROMEDIO:'AVERAGE', MITTELWERT:'AVERAGE',
  MINIMO:'MIN', MAXIMO:'MAX', 'CONT.NUM':'COUNT', CONTAR:'COUNT', ANZAHL:'COUNT',
  ARRED:'ROUND', REDONDEAR:'ROUND', RUNDEN:'ROUND', SEERRO:'IFERROR', 'SI.ERROR':'IFERROR',
  WENNFEHLER:'IFERROR', PRODUTO:'PRODUCT', PRODUCTO:'PRODUCT', PRODUKT:'PRODUCT'
}
const allowed = new Set(['SUM','AVERAGE','MIN','MAX','COUNT','ROUND','IFERROR','PRODUCT','ABS'])
const externalId = /^(?:id|cpf|cnpj|cep|matr[ií]cula|identificador|c[oó]digo|telefone|celular|phone|zip|postal code|code|kennung|telefon)\b/i
export function numeric(value, heading='', lang='pt-BR'){
  if (!value.trim()) return null
  if (externalId.test(heading.trim())) return value
  const currency = (value.match(/R\$|US\$|€|\$|\b(?:BRL|USD|EUR)\b/i)||heading.match(/R\$|US\$|€|\$|\b(?:BRL|USD|EUR)\b/i))?.[0]?.toUpperCase()
  const percent = /%$/.test(value)
  const raw = value.replace(/\u2212/g,'-').replace(/^(?:R\$|US\$|€|\$|BRL|USD|EUR)\s*/i,'')
    .replace(/\s*(?:R\$|US\$|€|\$|BRL|USD|EUR|%)$/i,'').trim()
  if (!/^[+-]?\d[\d., \u00a0\u202f]*$/.test(raw) || /^[+-]?0\d/.test(raw) || raw.replace(/\D/g,'').length>15) return value
  let n = raw
  if (/\s/.test(n)){
    if(!/^[+-]?\d{1,3}(?:\s\d{3})+(?:[.,]\d+)?$/.test(n))return value
    n=n.replace(/\s/g,'')
  }
  const br = /^[+-]?[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?$/.test(n)
  const us = /^[+-]?[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/.test(n)
  const decimalComma = currency==='R$'||currency==='BRL'||(!['$','US$','USD'].includes(currency)&&lang!=='en')
  const multiple = (n.match(/[.,]/g)||[]).length>1
  if(br&&(multiple||decimalComma&&!percent)) n=n.replaceAll('.','').replace(',','.')
  else if(us&&(multiple||!decimalComma&&!percent)) n=n.replaceAll(',','')
  else if(!multiple)n=n.replace(',','.')
  else return value
  return /^[+-]?\d+(?:\.\d+)?$/.test(n)? Number(n)/(percent?100:1):value
}

function coords(ref){
  const [,letters,digits] = /^\$?([A-Z]{1,3})\$?([1-9]\d{0,6})$/.exec(ref)||[]
  if(!letters)throw Error('ref')
  let c=0
  for(const ch of letters)c=26*c+ch.charCodeAt(0)-64
  if(c>16384||+digits>1048576)throw Error('ref')
  return [+digits-1,c-1]
}
function parseFormula(value,row,col){
  if(value.length>420)return null
  let formula=value.slice(1).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim()
  if(formula.includes(';'))formula=formula.replace(/(\d),(?=\d)/g,'$1.').replaceAll(';',',')
  formula=formula.replace(/[A-Z.]+(?=\s*\()/g,fn=>Object.hasOwn(aliases,fn)?aliases[fn]:fn)
  const tokens=formula.match(/\$?[A-Z]{1,3}\$?[1-9]\d*|[A-Z]+|\d+(?:\.\d+)?|\.\d+|[()+*/^,:%-]|\S/g)||[]
  let at=0
  const take=x=>tokens[at]===x&&++at
  function primary(depth){
    if(depth>32)throw Error('depth')
    const t=tokens[at++]
    if(t==='('){
      const expr=add(depth+1)
      if(!take(')'))throw Error('group')
      return expr
    }
    if(t==='-'||t==='+')return {op:t==='-'?'neg':'pos',args:[primary(depth+1)]}
    if(/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(t)&&Number.isFinite(Number(t)))return Number(t)
    if(allowed.has(t)&&take('(')){
      const args=[]
      do {args.push(add(depth+1))} while(take(','))
      if(!take(')')||(['IFERROR','ROUND'].includes(t)&&args.length!==2)||(t==='ABS'&&args.length!==1))throw Error('args')
      return {op:t,args}
    }
    const [r,c]=coords(t)
    const [rr,cc]=take(':')?coords(tokens[at++]):[r,c]
    const a=Math.min(r,rr),b=Math.min(c,cc),y=Math.max(r,rr),x=Math.max(c,cc)
    if(row>=a&&row<=y&&col>=b&&col<=x)throw Error('self')
    return {a,b,y,x}
  }
  function pct(d){let n=primary(d);while(take('%'))n={op:'%',args:[n]};return n}
  function binary(ops,next){return d=>{
    let n=next(d)
    while(ops.includes(tokens[at]))n={op:tokens[at++],args:[n,next(d)]}
    return n
  }}
  const power=binary(['^'],pct), mul=binary(['*','/'],power),add=binary(['+','-'],mul)
  const tree=add(0)
  if(at!==tokens.length)throw Error('trailing')
  return {formula:tokens.join(''),tree}
}

// Cache numeric results for read-only mobile viewers. Leave an unknown value
// uncached for the spreadsheet engine, rather than guessing a result.
export function sheetValues(rows,lang){
  const expr=new Map(), values=rows.map((line,r)=>line.map((v,c)=>{
    if(!r)return v
    if(!v.startsWith('='))return numeric(v,rows[0][c],lang)
    try{
      const parsed=parseFormula(v,r,c)
      if(parsed){
        const cell={formula:parsed.formula}
        expr.set(cell,parsed.tree)
        return cell
      }
    }catch{}
    return v
  }))
  const busy=new Set(), unknown=Symbol(), excelError=Symbol()
  let budget=100000
  function get(r,c){
    if(--budget<0)throw unknown
    const v=values[r]?.[c]??null
    if(!expr.has(v))return v
    if('result' in v)return v.result
    if(busy.has(v)||busy.size>60)throw unknown
    busy.add(v)
    try{
      const n=scalar(run(expr.get(v)))
      if(!Number.isFinite(n))throw unknown
      v.result=Number(n.toPrecision(15))
      return v.result
    }finally{busy.delete(v)}
  }
  function scalar(x){
    if(x===null)return 0
    if(typeof x!=='number'||!Number.isFinite(x))throw unknown
    return x
  }
  function run(t){
    if(--budget<0)throw unknown
    if(typeof t==='number')return t
    if('a' in t){
      if(t.x===t.b&&t.y===t.a)return get(t.a,t.b)
      if((t.x-t.b+1)*(t.y-t.a+1)>20000)throw unknown
      const list=[]
      for(let r=t.a;r<=t.y;r++)for(let c=t.b;c<=t.x;c++)list.push(get(r,c))
      return list
    }
    if(t.op==='IFERROR'){
      try{return run(t.args[0])}catch(e){if(e!==excelError)throw e;return run(t.args[1])}
    }
    const args=t.args.map(run)
    if(['SUM','MIN','MAX','AVERAGE','COUNT','PRODUCT'].includes(t.op)){
      const ns=args.flat().filter(v=>typeof v==='number')
      if(t.op==='COUNT')return ns.length
      if(!ns.length){if(t.op==='AVERAGE')throw excelError;return 0}
      if(t.op==='MIN')return ns.reduce((a,b)=>Math.min(a,b))
      if(t.op==='MAX')return ns.reduce((a,b)=>Math.max(a,b))
      if(t.op==='PRODUCT')return ns.reduce((a,b)=>a*b,1)
      return ns.reduce((a,b)=>a+b,0)/(t.op==='AVERAGE'?ns.length:1)
    }
    const [a,b]=args.map(scalar)
    switch(t.op){
      case 'pos':return a
      case 'neg':return -a
      case '%':return a/100
      case '+':return a+b
      case '-':return a-b
      case '*':return a*b
      case '/':if(!b)throw excelError;return a/b
      case '^':return a**b
      case 'ABS':return Math.abs(a)
      case 'ROUND':{
        if(!Number.isInteger(b)||Math.abs(b)>15)throw unknown
        const factor=10**b
        return Math.sign(a)*Math.round(Number((Math.abs(a)*factor).toPrecision(15)))/factor
      }
      default:throw unknown
    }
  }
  values.forEach((row,r)=>row.forEach((v,c)=>{if(expr.has(v))try{get(r,c)}catch{}}))
  return values
}

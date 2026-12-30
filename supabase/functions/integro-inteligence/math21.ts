// Grammar only. No dynamic code, identifiers or remote calls.
export function calculate(input:string){
 const fail=():never=>{throw Error('Confira a operação. Use parênteses e números sem separador de milhar.')}
 if(!input||input.length>200||/\d\s+\d/.test(input))fail()
 let s=input.replace(/\s/g,'').replaceAll('π','pi').replaceAll('√','sqrt').replaceAll('÷','/').replaceAll('×','*').replaceAll('−','-').replaceAll(',','.').toLowerCase(),i=0
 const eat=(v:string)=>{if(!s.startsWith(v,i))return false;i+=v.length;return true}
 const atom=():number=>{
  if(eat('(')){const x=sum();if(!eat(')'))fail();return x}
  if(eat('pi'))return Math.PI
  if(eat('sqrt')||eat('raiz'))return Math.sqrt(atom())
  const m=s.slice(i).match(/^(?:\d+(?:\.\d+)?|\.\d+)/)
  if(!m)return fail()
  i+=m[0].length;return Number(m[0])
 }
 const power=():number=>{
  if(eat('-'))return -power()
  if(eat('+'))return power()
  let x=atom();if(eat('%'))x/=100
  return eat('^')?x**power():x
 }
 const term=()=>{let x=power();for(;;){if(eat('*'))x*=power();else if(eat('/'))x/=power();else return x}}
 const sum=()=>{let x=term();for(;;){if(eat('+'))x+=term();else if(eat('-'))x-=term();else return x}}
 const x=sum()
 if(s.length!==i||!Number.isFinite(x)||Math.abs(x)>Number.MAX_SAFE_INTEGER)fail()
 return +x.toPrecision(15)
}
export function checks(text:string){
 const out:string[]=[]
 for(let line of text.split(/[\n;?!]/).slice(0,100)){
  line=line.trim().replace(/^(?:calcule|resolva|quanto (?:dá|da|é|e|vale)|confira|verifique|resultado de)\s*:?\s*/i,'').replace(/[.:]$/,'')
  const [lhs,rhs,extra]=line.split('=')
  if(extra!==undefined||!/[+×*÷/^%√-]/.test(lhs)||/\d\.\d{3}\b/.test(line))continue
  try{const n=calculate(lhs);out.push(lhs+' = '+n+(rhs?.trim()?(Math.abs(n-calculate(rhs))<1e-10?' (confere)':' (diverge de '+rhs+')'):''))}catch{}
  if(out.length===8)break
 }
 return out
}

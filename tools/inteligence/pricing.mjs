// The server publishes the price points and validates the same curve before creating an order.
export function isPricing(t){
 const ok=v=>Number.isSafeInteger(v)&&v>0
 return t?.version===2&&t.enabled===true&&ok(t.base)&&ok(t.max)&&ok(t.min)&&
  Array.isArray(t.points)&&t.points.length>=2&&t.min===t.points[0]?.tokens&&
  t.max>=t.points.at(-1)?.tokens&&Number.isSafeInteger(t.max*t.points.at(-1)?.cents)&&
  t.points.every((p,i,arr)=>ok(p?.tokens)&&ok(p?.cents)&&(!i||p.tokens>arr[i-1].tokens&&p.cents>arr[i-1].cents&&p.tokens-arr[i-1].tokens>=p.cents-arr[i-1].cents))
}
export const validQty=(tokens,t)=>Number.isSafeInteger(tokens)&&tokens>=t.min&&tokens<=t.max

// All prices in centavos. Above the last point, keep its unit rate.
function convert(value,points,from,to,round){
 for(let i=1;i<points.length;i++){
  const lo=points[i-1],hi=points[i]
  if(value<=hi[from]){
   const a=(value-lo[from])*(hi[to]-lo[to])
   return lo[to]+round(a/(hi[from]-lo[from]))
  }
 }
 const last=points.at(-1)
 return round(value*last[to]/last[from])
}
export function priceFor(tokens,t){
 return validQty(tokens,t)?convert(tokens,t.points,'tokens','cents',Math.ceil):null
}
export function tokensFor(cents,t){
 if(!Number.isSafeInteger(cents)||cents<t.points[0].cents||cents>priceFor(t.max,t))return null
 const qty=Math.min(t.max,convert(cents,t.points,'cents','tokens',Math.floor))
 return priceFor(qty,t)===cents?qty:null
}
export function centsFromText(text){
 const match=/^(\d+)(?:[.,](\d{0,2}))?$/.exec(text.trim())
 if(!match)return null
 const cents=Number(match[1])*100+Number((match[2]||'').padEnd(2,'0'))
 return Number.isSafeInteger(cents)?cents:null
}

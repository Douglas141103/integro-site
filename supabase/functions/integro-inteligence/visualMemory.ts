// Per-conversation lookups only. The authenticated RPC checks the owner of both objects.
type Row=Record<string,any>
type Load=(op:string,p:Row)=>Promise<Row>
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const series=/^imagem\s+(\d{1,2})\/(\d{1,2})\s+—\s*/
const ordinals=['primeir','segund','terceir','quart','quint','sext','setim','oitav','non','decim']
const numbers=['um','dois','tres','quatro','cinco','seis','sete','oito','nove','dez']
const noun='(?:imagem|arte|ilustracao|foto|figura|desenho|cartaz|banner|logo|image|picture)'
const ordinal='(?:'+ordinals.join('|')+')[ao]'
const label='(?:\\d{1,3}(?!\\d)|'+numbers.join('|')+'|'+ordinal+')'
const after=new RegExp('\\b'+noun+'\\s*(?:(?:numero|n[º°o.]?|#)\\s*)?('+label+')(?![a-z0-9]|\\s*[x:/]\\s*\\d)','g')
const before=new RegExp('\\b('+ordinal+'|\\d{1,2}[ªº])\\s+'+noun+'\\b','g')
const shorthand=new RegExp('\\b(?:gostei d[ao]|prefiro [ao]|use [ao]|escolhi [ao]|pegue [ao]|com [ao]|transforme [ao]|edite [ao]|a de numero)\\s+('+label+')\\b','g')
function position(raw:string){
 const num=parseInt(raw)
 if(!isNaN(num))return num
 const word=numbers.indexOf(raw)
 return word<0?ordinals.indexOf(raw.slice(0,-1))+1:word+1
}
export function visualIntent(question:string,explicit=false){
 const raw=normalize(question).trim().replace(/\b(imagem|foto|arte|ilustracao)\s+(?:n[º°.]?\s*|numero\s*)?(\d{1,2})[ªº°](?![a-z])/g,'$1 $2'),batch=raw.match(series)
 const text=raw.replace(series,'').split('\ngere so a imagem ')[0].trim()
 const a4=/\ba[ -]?4\b/.test(text)
 const template=/\b(?:templat[eiy]?|tamplayt|templayt|modelo de folha|folha timbrada|papel timbrado|papel de carta|moldura|fundo de pagina|cabecalho)\b/.test(text)
 const format=a4||/\b(?:horizontal|vertical|(?:formato|orientacao|modo) (?:de )?(?:paisagem|retrato|quadrado)|16:9|9:16|1:1)\b/.test(text)
 const edit=/\b(?:edite?|ajuste|adapte|altere|mude|troque|remova|retire|refaca|refaz|alargue|encaixe|transforme|transforma|coloque|coloca|deixe|deixa|pegue|adicione|acrescente|substitua|use|utilize|mantenha|converta|redimensione|amplie|corrija|recrie|preserve|aplique|modifique|personalize|turn|edit|change|resize)\b/.test(text)
 const make=/\b(?:faca|faz|fazer|crie|cria|criar|gere|gera|gerar|produza|monte|desenhe|quero|preciso|create|make|generate)\b/.test(text)
 const explain=/^(?:como\b|quanto\b|qual\b|por que\b|explique\b|descreva\b|analise\b|avalie\b|nao\b)|\b(?:prompt|tutorial|instrucoes para|sem gerar)\b/.test(text)
 const ids=new Set<number>()
 const visualClue=format||template||explicit||/\b(?:imagem|imagens|foto|desenho|arte|ilustracao|cores|cor|fundo|personagem|borda|logotipo|banner|cartaz|logo)\b/.test(text)
 for(const m of text.matchAll(after)){
  if(/^(?:um|dois)$/.test(m[1])&&/^\s+[a-z]/.test(text.slice(m.index+m[0].length))&&!/^\s+(?:e|para|em|como|com)\b/.test(text.slice(m.index+m[0].length)))continue
  if(/^\s*(?:anos|pessoas|alunos|vezes|objetos|criancas|cm|mm|px|por cento)\b/.test(text.slice(m.index+m[0].length)))continue
  ids.add(position(m[1])||-1)
 }
 for(const m of text.matchAll(before))ids.add(position(m[1])||-1)
 if(visualClue)for(const m of text.matchAll(shorthand)){
  if(!/^\s*(?:imagens|desenhos|fotos|artes|ilustracoes|anos|cm|mm|alunos)\b/.test(text.slice(m.index+m[0].length)))ids.add(position(m[1])||-1)
 }
 if(/\b(?:imagem|imagens|fotos?|artes?|ilustracoes?)\s+\d+\s*(?:e|,|ou|\+)\s*(?:a )?\d+\b/.test(text))ids.add(-1)
 const recent=/\b(?:(?:ultima|anterior|essa|esta|dessa|desta|nessa|nesta|a mesma|na mesma|da ultima) (?:imagem|ilustracao|arte|foto|figura|logomarca)|(?:imagem|desenho|foto|arte) anterior|use a ultima|com a ultima|use a imagem|edite a imagem|transforme a imagem|mude a imagem|a partir da imagem|a partir dela|a partir dele|nessa mesma|igual a anterior)\b/.test(text)
 const referred=ids.size>0||recent
 const follow=edit&&/^(?:por favor[ ,]+)?(?:agora )?(?:mude|troque|altere|remova|retire|deixe|refaca|ajuste|adicione|coloque|transforme|redimensione|converta|adapte|passe)\b/.test(text)&&
  (format||template||/\b(?:fundo|cor|cores|personagem|borda|margem|roupa|cabelo|logotipo)\b/.test(text))
 const implicit=!referred&&!batch&&!explain&&(follow||(format&&/^(?:agora )?(?:em |no formato |formato |a[ -]?4\b|horizontal\b|vertical\b)/.test(text)))
 const wants=explicit||(!explain&&((referred&&(edit||make||format||template))||(template&&(a4||/\b(?:papel timbrado|folha timbrada|moldura)\b/.test(text)&&(make||edit)))||(/\b(?:imagem|arte|cartaz|banner|ilustracao|foto)\b/.test(text)&&format&&make)))
 return {wants,implicit,target:ids.size>1?-1:ids.size?[...ids][0]:recent||implicit?0:null,
  explain,batchIndex:batch?Number(batch[1]):0,a4,template,text}
}
export type Intent=ReturnType<typeof visualIntent>
export function visualSize(v:Intent){
 const t=v.text
 const wide=/\b(?:horizontal|deitado|landscape|formato (?:de )?paisagem|orientacao (?:de )?paisagem|modo paisagem|a[ -]?4 (?:em )?paisagem|16\s*:\s*9)\b/.test(t)
 if(v.a4)return wide?'1584x1120':'1120x1584'
 if(/\b16\s*:\s*9\b/.test(t))return '1536x864'
 if(/\b9\s*:\s*16\b/.test(t))return '864x1536'
 if(/\b1\s*:\s*1\b|\bquadrad[ao]\b/.test(t))return '1024x1024'
 if(wide)return '1536x1024'
 if(/\b(?:vertical|portrait|formato (?:de )?retrato|modo retrato|orientacao retrato|em pe)\b/.test(t))return '1024x1536'
 return ''
}
export function artInstructions(v:Intent,hasRef:boolean,size:string){
 const rules=[]
 if(hasRef)rules.push('Edite a referência visual anexada. Preserve identidade, traços, personagens, logotipo, paleta, estilo e texto da referência, exceto pelas alterações pedidas. Não substitua a arte por um desenho genérico. Não imprima o número da referência.')
 if(size)rules.push('Componha a imagem no formato '+(v.a4?'A4 ':'')+size+'. Adapte o espaço de fundo à nova proporção sem esticar, cortar ou deformar os elementos principais. Entregue apenas a arte plana, sem mockup, perspectiva, moldura externa ou sombra de papel.')
 if(v.template)rules.push('Modelo utilizável em documento. Preserve uma área central ampla, clara e livre para escrita, respeite margens de impressão e use a arte na periferia ou cabeçalho conforme o pedido. Não invente campos, rótulos nem textos.')
 return rules.join(' ')
}
export async function findVisual(p:Row,v:Intent,rpc:Load):Promise<Row>{
 if(!p.token||!p.thread||v.target===null||v.target<0||v.target>10)return {}
 const history=await rpc('turns',{token:p.token,thread:p.thread})
 if(history.err)return {err:history.err}
 const rows:Row[]=history.turns||[]
 const isArt=(t:Row)=>t.picture&&!t.teaching&&!t.worksheet&&!t.kind
 // Implicit requests can only refer to the immediately preceding reply.
 if(v.implicit&&(!rows.length||!isArt(rows[rows.length-1])))return {}
 const images=rows.filter(isArt)
 if(v.batchIndex>1)images.splice(Math.max(0,images.length-v.batchIndex+1))
 let chosen:Row|undefined
 if(v.target===0)chosen=images.at(-1)
 else{
  // Use the latest numbered series, including partial series. Never fall through to an older set.
  let numbered=false
  for(let i=images.length-1;i>=0;i--){
   const tag=normalize(images[i].question||'').match(series)
   if(!tag){if(numbered)break;continue}
   numbered=true
   if(Number(tag[1])===v.target){chosen=images[i];break}
   if(tag[1]==='1')break
  }
  if(!numbered&&rows.length<60)chosen=images[v.target-1]
 }
 if(!chosen)return {}
 const file=await rpc('picture',{token:p.token,thread:p.thread,id:chosen.id})
 if(file.err)return {err:file.err}
 const data=file.image
 if(typeof data!=='string'||data.length>12582912||!data.startsWith('/9j/')||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))return {}
 return {photo:'data:image/jpeg;base64,'+data,previousSize:visualSize(visualIntent(chosen.question||''))}
}

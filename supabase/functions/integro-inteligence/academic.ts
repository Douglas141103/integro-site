// Only fixed instructions, never interpolate a teacher's free text into system rules.
type Academic = {kind:'plan'|'activity'|'exam'|'quiz', count?:number, layout?:string, cents?:number}
type Row = Record<string,any>
export function readAcademic(v:Row, type:string):Academic|null {
 if(!v||typeof v!=='object'||!['plan','activity','exam','quiz'].includes(v.kind)||
    (v.kind==='quiz'?'exam':v.kind)!==type)return null
 if(v.kind==='plan')return {kind:'plan'}
 if(!Number.isInteger(v.count)||v.count<1||v.count>16||
    !['mixed','choice','lines','math'].includes(v.layout)||v.count===1&&v.layout==='mixed')return null
 if(v.kind==='activity')return {kind:v.kind,count:v.count,layout:v.layout}
 if(!Number.isInteger(v.cents)||v.cents<v.count||v.cents>100000)return null
 return {kind:v.kind,count:v.count,layout:v.layout,cents:v.cents}
}
export function higherRules(grade:string,q:string,session:Academic|null) {
 const fold=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 const higher=/\b(ensino superior|educacion superior|higher education|hochschule|hochschulbildung|faculdade|universitari[oa]s?|universidade|universidad|university|universitat|undergraduate|postgraduate|college.level|graduacao|mestrado|doutorado|licenciatura|bacharelado|pos.graduacao|masterstudium|bachelorstudium)\b/
 const g=fold(grade), request=fold(q)
 if(!session&&!higher.test(g)&&(!higher.test(request)||/\b(?:infantil|fundamental|ensino medio|eja|[1-9]º ano|primary school|high school)\b/.test(g)))return ''
 const aim=session?.kind
 const common=' Ensino superior. Escreva para adultos conforme o curso, a disciplina, a etapa e os pré-requisitos indicados. Na formação docente, distinga o universitário do público escolar que ele estuda. Sem infantilização ou códigos da BNCC como currículo universitário. Use terminologia precisa, problemas autênticos, análise de evidências, aplicação, argumentação e decisões justificadas. Em pós-graduação aprofunde método, limites e comparação crítica de fontes. Não invente referências, citações, DOI, ementas oficiais ou normas institucionais. Identifique dados simulados. '
 if(aim==='plan')return common+' Planeje no horizonte e na carga horária pedidos. Diferencie plano de aula, unidade e plano de ensino semestral. Inclua ementa proposta, pré-requisitos, resultados observáveis, conteúdos, sequência com tempos que somem a duração, estratégias, recursos, evidências e critérios de avaliação alinhados a cada resultado. Inclua referências seguras ou tópicos de leitura a verificar. '
 if(aim==='activity')return common+' Proponha uma atividade de aplicação ou investigação, com contexto, dados suficientes, entregável e critérios observáveis. '
 if(aim==='quiz')return common+' Teste curto e formativo. Cada item verifica um objetivo específico com dados suficientes. Se houver gabarito, inclua devolutiva breve sobre o erro mais provável. '
 if(aim==='exam')return common+' Prova somativa. Distribua os itens pelos objetivos e níveis cognitivos, inclua situações profissionais ou problemas integradores compatíveis com o tempo. No gabarito solicitado explique o raciocínio ou explicite critérios para crédito parcial. '
 return common+' Em planos, alinhe resultados, cronograma, metodologia e avaliação à carga horária. Em atividades, peça uma produção verificável. Em provas, equilibre aplicação e análise e confira a soma da pontuação. Em testes, priorize diagnóstico breve. '
}
export function points(cents:number,n:number,i:number,lang:string){
 const share=Math.floor(cents/n)+(i<cents%n?1:0)
 return (share/100).toFixed(2).replace(/\.00$/,'').replace('.',lang==='en'?'.':',')
}
// Compose student and instructor documents from different fields. Never concatenate the student's copy with solutions.
export function academicDocument(a:Academic,d:Row,withKey:boolean,lang:string){
 if(!a.count||!Array.isArray(d.items)||d.items.length!==a.count)return null
 const str=(s:any,n:number)=>typeof s==='string'&&s.length<=n?s.trim():''
 const title=str(d.title,170),intro=str(d.intro,1100)
 if(!title||!intro)return null
 const names:Record<string,string[]>={'pt-BR':['Atividade','Prova','Teste','Nome','Data','Total','pontos'],es:['Actividad','Examen','Prueba corta','Nombre','Fecha','Total','puntos'],de:['Übung','Klausur','Kurztest','Name','Datum','Gesamt','Punkte'],en:['Assignment','Exam','Quiz','Name','Date','Total','points']}
 const l=names[lang]||names['pt-BR'],label=l[a.kind==='activity'?0:a.kind==='exam'?1:2]
 const out=['# '+label+' · '+title,l[3]+' _________________________________     '+l[4]+' ____/____/______']
 if(a.cents)out.push('**'+l[5]+' · '+points(a.cents,1,0,lang)+'**')
 out.push(intro)
 const answers:string[]=[], seen=new Set<string>()
 let choice=0
 for(const [i,item] of d.items.entries()){
  const prompt=str(item?.prompt,2000).replace(/^\s*\d{1,2}[.)]\s+/,'')
  const opts=item?.choices, space=item?.space
  if(!prompt||seen.has(prompt)||!Array.isArray(opts)||!['lines','math','choice'].includes(space)||a.layout!=='mixed'&&space!==a.layout)return null
  seen.add(prompt)
  const score=a.cents?' ('+points(a.cents,a.count,i,lang)+' / '+points(a.cents,1,0,lang)+')':''
  const number='**'+(i+1)+'.'+score+'** '
  out.push(number+prompt)
  if(space==='choice'){
   const clean=opts.map((s:unknown)=>str(s,450).replace(/^[A-D][.)]\s*/i,''))
   if(clean.length!==4||new Set(clean).size!==4||clean.includes(''))return null
   choice++
   out.push(clean.map((s:string,j:number)=>String.fromCharCode(65+j)+') '+s).join('\n\n'))
  }else{
   if(opts.length)return null
   out.push(space==='math'?'[[MATH]]':'[[LINES]]')
  }
  if(withKey){
   const solution=str(item.solution,1800)
   if(!solution)return null
   answers.push(number+solution)
  }
 }
 if(a.layout==='mixed'&&(choice===0||choice===a.count))return null
 const document=out.join('\n\n'),key=answers.join('\n\n')
 if(document.length>29000||key.length>11000)return null
 return {document,key}
}

// Old clients could wrap an already formatted university brief in a second
// worksheet. Match only that exact format, not a teacher's free-form request.
export function unwrapUniversity(body:Row){
 if(body.mode!=='pedagogy'||body.edu?.academic||typeof body.question!=='string')return body
 const guided=body.file==='activity'
 const text=guided?body.worksheet?.topic:body.question
 if(typeof text!=='string')return body
 const q=text.trim().replace(/^(?:Atividade \d+ · )+(?=Atividade · Ensino superior · )/i,'')
 if(!/^Atividade · Ensino superior · (Graduação|Especialização|Mestrado|Doutorado)\b/iu.test(q))return body
 const details=q.match(/^Quantas questões\? (\d{1,2}) · (Mista|Múltipla escolha|Respostas abertas|Cálculos) · (Fácil|Intermediária|Desafiadora|Progressiva)[ \t]*\r?$/mi)
 if(!details||!q.includes('Aplicação prática com situações da área e critérios de entrega.'))return body
 const layout=details[2]==='Mista'?'mixed':details[2]==='Múltipla escolha'?'choice':details[2]==='Cálculos'?'math':'lines'
 const question=q.replace(/\r?\n[^\n]* · \d+ (?:questões|questão)\s*$/i,'')
 const grade=question.split('\n')[0].split(' · ').slice(1).join(' · ').trim().slice(0,80)
 const art=body.edu?.art||'no'
 return {...body,file:'',worksheet:undefined,question,edu:{...body.edu,type:'activity',art,grade,
  modelId:undefined,preset:undefined,noTemplate:true,key:question.includes('Gabarito em arquivo separado'),
  academic:{kind:'activity',count:Number(details[1]),layout},school:body.worksheet?.paper?.school||body.edu?.school||''}}
}
export function questionBlocks(count:number){
 const n=Math.ceil(count/6)
 return Array.from({length:n},(_,i)=>({start:Math.floor(count*i/n)+1,end:Math.floor(count*(i+1)/n)}))
}

// The teacher's visible request is also a usable brief on older deployments.
export function universityRequest(v,tr) {
 const plan=v.kind==='plan', scored=v.kind==='exam'||v.kind==='quiz'
 const grade=[tr('Ensino superior'),tr(v.degree),v.term].filter(Boolean).join(' · ').slice(0,80)
 const academic={kind:v.kind}
 const parts=[tr(v.label)+' · '+grade,v.course+' / '+v.subject,v.topic,tr(v.description)]
 if(plan)parts.push(tr(v.scope))
 else {
  academic.count=Number(v.count)
  academic.layout=v.layout
  parts.push([tr('Quantas questões?')+' '+academic.count,tr(v.format),tr(v.level)].join(' · '))
  if(scored){
   academic.cents=Math.round(Number(v.points)*100)
   parts.push(tr('Pontuação total')+' · '+v.points)
  }
 }
 if(v.duration)parts.push(tr('Duração ou carga horária')+' · '+v.duration)
 const key=!plan&&v.key===true
 if(key)parts.push(tr('Gabarito em arquivo separado'))
 return {question:parts.join('\n'),options:{type:scored?'exam':v.kind,academic,grade,school:v.school,art:v.art,key,noTemplate:true}}
}

export function universityForm({panel,modal,esc,tr,select,figures,seed,submit}){
 const types={plan:'Planejamento',activity:'Atividade',exam:'Prova',quiz:'Teste'}
 const hints={
  plan:'Resultados de aprendizagem, metodologia, cronograma e avaliação.',
  activity:'Aplicação prática com situações da área e critérios de entrega.',
  exam:'Avaliação com problemas contextualizados e pontuação por questão.',
  quiz:'Verificação rápida da aprendizagem com questões curtas.'
 }
 const degree=['Graduação','Especialização','Mestrado','Doutorado']
 const scopes=['Plano de aula','Plano de unidade','Plano de ensino semestral']
 const formats={mixed:'Mista',choice:'Múltipla escolha',lines:'Respostas abertas',math:'Cálculos'}
 const options=a=>Object.fromEntries(a.map(v=>[v,v]))
 const choose=(label,name,values,value)=>'<label>'+label+select(name,values,value)+'</label>'
 const field=(label,name,ex,max,required=false)=>'<label>'+label+'<input name="'+name+'" maxlength="'+max+'" placeholder="'+ex+'" '+(required?'required ':'')+'value="'+esc(seed[name]||'')+'"></label>'
 panel('Ensino superior','<form id="universityForm">'+
  '<div class="uniPair">'+choose('Tipo de material','kind',types,seed.kind)+choose('Nível de formação','degree',options(degree),degree[0])+'</div>'+
  '<small id="uniHint" aria-live="polite" class="raw"></small>'+
  '<div class="uniPair">'+field('Curso','course','Ex. Administração',120,true)+field('Disciplina','subject','Ex. Estatística aplicada',120,true)+'</div>'+
  '<div class="uniPair">'+field('Semestre ou período','term','Ex. 3º semestre',35)+field('Instituição (opcional)','school','',150)+'</div>'+
  '<label>Tema e objetivos de aprendizagem<textarea required name="topic" rows="3" maxlength="1800" placeholder="Ex. Interpretar intervalos de confiança em pesquisas de mercado">'+esc(seed.topic||'')+'</textarea></label>'+
  '<div class="uniPair"><div id="uniScope">'+choose('Abrangência do plano','scope',options(scopes),scopes[0])+'</div>'+
  '<label><span id="uniDuration" class="raw"></span><input name="duration" maxlength="100" value="'+esc(seed.duration||'')+'"></label></div>'+
  '<fieldset id="uniItems"><div class="uniPair">'+choose('Formato das questões','layout',formats,'mixed')+
   choose('Dificuldade','level',options(['Fácil','Intermediária','Desafiadora','Progressiva']),'Intermediária')+'</div>'+
   '<div class="uniPair"><label>Questões (1 a 15)<input required type="number" inputmode="numeric" name="count" min="1" max="15" step="1" value="5"></label>'+
   '<label id="uniScore">Pontuação total<input required type="number" inputmode="decimal" name="points" step="0.01" min="0.01" max="1000" value="10"></label></div>'+
   '<label class="checkline"><input type="checkbox" name="key" checked>Gabarito em arquivo separado</label></fieldset>'+
   figures('no')+'<small>A geração usa tokens do saldo.</small><button type="submit" class="primary">Gerar material</button></form>')
 const f=modal.querySelector('#universityForm'),el=f.elements
 const hint=f.querySelector('#uniHint'),scope=f.querySelector('#uniScope'),items=f.querySelector('#uniItems')
 const update=()=>{
  const kind=el.kind.value, plan=kind==='plan',scored=kind==='exam'||kind==='quiz'
  hint.textContent=tr(hints[kind])
  scope.hidden=el.scope.disabled=!plan
  items.hidden=items.disabled=plan
  el.points.disabled=f.querySelector('#uniScore').hidden=!scored
  el.duration.required=plan
  f.querySelector('#uniDuration').textContent=tr(plan?'Duração ou carga horária':'Tempo disponível (opcional)')
  el.duration.placeholder=tr(plan&&el.scope.value===scopes[2]?'Ex. 60 horas em 15 semanas':'Ex. 90 minutos')
  el.count.setCustomValidity(!plan&&el.layout.value==='mixed'&&el.count.valueAsNumber===1?tr('Escolha dois ou mais itens para o formato misto.'):'')
  el.points.setCustomValidity(scored&&Math.round(el.points.valueAsNumber*100)<el.count.valueAsNumber?tr('Use ao menos 0,01 ponto por questão.'):'')
 }
 f.oninput=e=>{e.target.setCustomValidity?.('');update()}
 f.onchange=update
 f.onsubmit=e=>{
  e.preventDefault()
  update()
  for(const input of f.querySelectorAll('input[required],textarea[required]')){
   if(!input.matches(':disabled')&&!input.value.trim())input.setCustomValidity(tr('Verifique os campos.'))
  }
  if(!f.reportValidity())return
  const v=Object.fromEntries([...new FormData(f)].map(([k,val])=>[k,val.trim()]))
  submit(universityRequest({...v,label:types[v.kind],description:hints[v.kind],format:formats[v.layout],key:el.key.checked},tr))
 }
 update()
 modal.scrollTop=0
}

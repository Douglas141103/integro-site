import {tr} from './locale.js'
const levels=[['support','Fácil','Com apoio e exemplos'],['regular','Intermediária','No nível da turma'],['advanced','Desafiadora','Aplicação em novos contextos'],['progressive','Progressiva','Do básico ao avançado']]
const layouts=[['lines','Respostas abertas','Linhas para escrever'],['math','Cálculos','Grade e linhas para a resposta'],['choice','Múltipla escolha','Quatro alternativas por questão'],['mixed','Mista','Alternativas e questões abertas']]
const steps=['Qual é o tema da atividade?','Para qual série ou etapa?','Qual o grau de dificuldade?','Como será a folha?','Quantas questões?']
export function startActivity({panel,modal,icon,esc,submit,seed={}}){
 const spec={topic:'',grade:'',level:'progressive',layout:'mixed',count:5,...seed}
 let page=0
 const short=(items,v)=>tr(items.find(x=>x[0]===v)[1])
 function draw(){
  const prompt=steps[page],key=['topic','grade','level','layout','count'][page]
  let content=''
  if(page===0)content='<textarea id="inputLesson" maxlength="600" rows="4" required placeholder="Ex. Frações equivalentes no cotidiano"></textarea><small>Inclua a disciplina e o que os alunos precisam praticar.</small>'
  else if(page===1)content='<input id="inputLesson" maxlength="80" required placeholder="Ex. 6º ano do Ensino Fundamental"><div class="grades">'+['Educação Infantil','3º ano','6º ano','9º ano','Ensino Médio','EJA'].map(x=>'<button type="button" data-grade="'+x+'">'+x+'</button>').join('')+'</div><small>Digite a etapa da sua turma ou escolha uma sugestão.</small>'
  else if(page===2||page===3)content='<div class="lessonChoices">'+(page===2?levels:layouts).map(([v,title,desc])=>'<label><input type="radio" name="option" value="'+v+'" '+(v===spec[key]?'checked':'')+'><span><strong>'+title+'</strong><small>'+desc+'</small></span></label>').join('')+'</div>'
  else content='<div class="howMany"><button type="button" aria-label="Diminuir" data-n="-1">−</button><input id="inputLesson" type="number" required min="1" max="15" step="1" inputmode="numeric"><button type="button" aria-label="Aumentar" data-n="1">+</button></div><small>De 1 a 15 questões.</small><div class="lessonReview"><strong class="raw">'+esc(spec.topic)+'</strong><span class="raw">'+esc(spec.grade)+'</span><span class="raw">'+esc(short(levels,spec.level))+' · '+esc(short(layouts,spec.layout))+'</span></div><small>O PDF inclui espaço para resolver as questões. A análise pedagógica fica só no chat. A geração usa uma mensagem.</small>'
  const nav='<div class="stepTrack" aria-hidden="true">'+steps.map((_,i)=>'<i class="'+(i<=page?'done':'')+'"></i>').join('')+'</div>'
  panel('Criar atividade','<form id="lesson">'+nav+'<div class="stepIndex"><span>Etapa</span> '+(page+1)+' / 5</div><h3 id="lessonPrompt">'+prompt+'</h3>'+content+'<div class="lessonNav"><button type="button" class="link" id="prevLesson">'+(page?'Voltar':'Cancelar')+'</button><button type="submit" class="primary"><span>'+(page===4?'Gerar atividade':'Continuar')+'</span>'+icon(page===4?'sparkles':'chevron-right')+'</button></div></form>')
  modal.scrollTop=0
  const form=modal.querySelector('#lesson'),field=form.querySelector('#inputLesson')
  if(field){
   field.value=spec[key]
   field.setAttribute('aria-labelledby','lessonPrompt')
   field.oninput=()=>field.setCustomValidity('')
   if(page<2)field.focus()
  }
  for(const b of form.querySelectorAll('[data-grade]'))b.onclick=()=>{field.value=tr(b.dataset.grade);field.setCustomValidity('');field.focus()}
  for(const b of form.querySelectorAll('[data-n]'))b.onclick=()=>{field.value=Math.min(15,Math.max(1,(parseInt(field.value)||0)+Number(b.dataset.n)));field.setCustomValidity('')}
  const value=()=>field?(page===4?Number(field.value):field.value.trim()):form.querySelector('input:checked').value
  form.querySelector('#prevLesson').onclick=()=>{
   if(!page){modal.close();return}
   if(page!==4||field.checkValidity())spec[key]=value()
   page--;draw()
  }
  form.onsubmit=e=>{
   e.preventDefault()
   const v=value()
   if(page<2&&v.length<2){field.setCustomValidity(tr('Digite pelo menos dois caracteres.'));field.reportValidity();return}
   spec[key]=v
   if(page===4){
    modal.close()
    submit({...spec},tr('Atividade')+' · '+spec.topic+'\n'+spec.grade+' · '+short(levels,spec.level)+' · '+short(layouts,spec.layout)+' · '+String(spec.count)+' '+tr(spec.count===1?'questão':'questões'))
   }else{page++;draw()}
  }
 }
 draw()
}

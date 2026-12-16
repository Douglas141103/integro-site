import {paperFields,bindPaper,paperOf} from './sheetLayout.js'
import {tr} from './locale.js'
const levels=[['support','Fácil','Com apoio e exemplos'],['regular','Intermediária','No nível da turma'],['advanced','Desafiadora','Aplicação em novos contextos'],['progressive','Progressiva','Do básico ao avançado']]
const layouts=[['lines','Respostas abertas','Linhas para escrever'],['math','Cálculos','Grade e linhas para a resposta'],['choice','Múltipla escolha','Quatro alternativas por questão'],['mixed','Mista','Alternativas e questões abertas']]
const steps=['Qual é o tema da atividade?','Para qual série ou etapa?','Qual o grau de dificuldade?','Como será a folha?','Como identificar a atividade?']
export function startActivity({panel,modal,icon,esc,submit,seed={},visual,picker,bindPicker}){
 const spec={topic:'',grade:'',level:'progressive',layout:'mixed',count:5,...seed}
 const max=visual?16:15
 let page=0
 const short=(items,v)=>tr(items.find(x=>x[0]===v)[1])
 function draw(){
  const prompt=steps[page],key=['topic','grade','level','layout','count'][page]
  let content=''
  if(page===0)content='<textarea id="inputLesson" maxlength="600" rows="4" required placeholder="Ex. Frações equivalentes no cotidiano"></textarea><small>Inclua a disciplina e o que os alunos precisam praticar.</small>'
  else if(page===1)content='<input id="inputLesson" maxlength="80" required placeholder="Ex. 6º ano do Ensino Fundamental"><div class="grades">'+['Educação Infantil','3º ano','4º ano','6º ano','9º ano','Ensino Médio','EJA'].map(x=>'<button type="button" data-grade="'+x+'">'+x+'</button>').join('')+'</div><small>Digite a etapa da sua turma ou escolha uma sugestão.</small>'
  else if(page===2||page===3)content='<div class="lessonChoices">'+(page===2?levels:layouts).map(([v,title,desc])=>'<label><input type="radio" name="option" value="'+v+'" '+(v===spec[key]?'checked':'')+'><span><strong>'+title+'</strong><small>'+desc+'</small></span></label>').join('')+'</div>'
  else content='<label class="countLabel" for="inputLesson">Quantas questões?</label><div class="howMany"><button type="button" aria-label="Diminuir" data-n="-1">−</button><input id="inputLesson" type="number" required min="1" max="'+max+'" step="1" inputmode="numeric"><button type="button" aria-label="Aumentar" data-n="1">+</button></div>'+paperFields(spec.paper,spec.grade,esc,visual)+'<div class="paperReview"><strong class="raw">'+esc(spec.topic)+'</strong><span class="raw">'+esc(spec.grade)+' · '+esc(short(levels,spec.level))+' · '+esc(short(layouts,spec.layout))+'</span></div><small>Gerar a atividade usa tokens. Ajustar a folha depois é grátis.</small>'
  if(page===3&&visual)content='<small>O modelo define a distribuição da folha. Escolha o tipo de questão.</small>'+content
  if(page===0&&picker)content=picker+content
  const nav='<div class="stepTrack" aria-hidden="true">'+steps.map((_,i)=>'<i class="'+(i<=page?'done':'')+'"></i>').join('')+'</div>'
  panel('Criar atividade','<form id="lesson">'+nav+'<div class="stepIndex"><span>Etapa</span> '+(page+1)+' / 5</div><h3 id="lessonPrompt">'+prompt+'</h3>'+content+'<div class="lessonNav"><button type="button" class="link" id="prevLesson">'+(page?'Voltar':'Cancelar')+'</button><button type="submit" class="primary"><span>'+(page===4?'Gerar atividade':'Continuar')+'</span>'+icon(page===4?'sparkles':'chevron-right')+'</button></div></form>')
  modal.scrollTop=0
  const form=modal.querySelector('#lesson'),field=form.querySelector('#inputLesson')
  if(page===0&&bindPicker)bindPicker(form,()=>({...spec,topic:field.value}))
  const paper=page===4?bindPaper(form,spec.grade):null
  if(field){
   field.value=spec[key]
   if(page===4&&visual?.v===3){
    const sync=()=>{
     const native=form.querySelector('#keepSource')?.checked
     field.readOnly=!!native
     if(native)field.value=visual.total
     form.querySelectorAll('[data-n]').forEach(b=>b.disabled=!!native)
    }
    form.querySelector('#keepSource')?.addEventListener('change',sync);sync()
   }
   if(page!==4)field.setAttribute('aria-labelledby','lessonPrompt')
   field.oninput=()=>field.setCustomValidity('')
   if(page<2)field.focus()
  }
  for(const b of form.querySelectorAll('[data-grade]'))b.onclick=()=>{field.value=tr(b.dataset.grade);field.setCustomValidity('');field.focus()}
  for(const b of form.querySelectorAll('[data-n]'))b.onclick=()=>{field.value=Math.min(max,Math.max(1,(parseInt(field.value)||0)+Number(b.dataset.n)));field.setCustomValidity('')}
  const value=()=>field?(page===4?Number(field.value):field.value.trim()):form.querySelector('input:checked').value
  form.querySelector('#prevLesson').onclick=()=>{
   if(!page){modal.close();return}
   if(page!==4||field.checkValidity())spec[key]=value()
   if(paper)spec.paper=paper(false)
   page--;draw()
  }
  form.onsubmit=e=>{
   e.preventDefault()
   const v=value()
   if(page<2&&v.length<2){field.setCustomValidity(tr('Digite pelo menos dois caracteres.'));field.reportValidity();return}
   spec[key]=v
   if(page===1&&spec.paper)spec.paper=paperOf(spec.paper,spec.grade)
   if(page===4){
    spec.paper=paper()
    if(!spec.paper)return
    modal.close()
    submit({...spec},tr('Atividade')+' '+spec.paper.number+' · '+spec.topic+'\n'+spec.grade+' · '+short(levels,spec.level)+' · '+short(layouts,spec.layout)+' · '+String(spec.count)+' '+tr(spec.count===1?'questão':'questões'))
   }else{page++;draw()}
  }
 }
 draw()
}

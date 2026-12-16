// A grade must be recognizable. Do not infer it from a class code, a date or the student's age.
export function canPair(grade){
 const g=String(grade||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
 if(/\b(infantil|maternal|bercario|creche|pre-escola|jardim|kindergarten|preschool)\b/.test(g))return false
 if(/\b(ensino medio|medio|em|high school|secundaria|oberstufe|superior|graduacao|universidade|faculdade|tecnico)\b/.test(g.replace(/\bem (?!$)/g,'')))return true
 const mapped=g.replace(/\b(primeir[oa]|segund[oa]|terceir[oa]|quart[oa]|quint[oa]|sext[oa]|setim[oa]|oitav[oa]|non[oa])\b/g,word=>String(['primeir','segund','terceir','quart','quint','sext','setim','oitav','non'].indexOf(word.slice(0,-1))+1))
 const levels=[...mapped.matchAll(/(?:^|\b(?:ef|ano|serie|grade|klasse|grado|turma)\s*|\s|[,/–-])0?([1-9]|1[0-3])(?=$|[\sºª°.,/–-]|[oa]\b|(?:st|nd|rd|th)\b|[a-z]\b|ano|serie|ef\b|em\b)/g)].map(m=>+m[1])
 return levels.length>0&&levels.every(n=>n>=4)&&!/\b(anos de idade|anos de vida|years old)\b/.test(g)
}
export function paperOf(raw,grade){
 const n=Number(raw?.number)
 return {...(raw?.adjusted===true?{adjusted:true}:{}),...(typeof raw?.useSource==='boolean'?{useSource:raw.useSource}:{}),header:raw?.header!==false,school:typeof raw?.school==='string'?raw.school.replace(/\s+/g,' ').trim().slice(0,150):'',number:Number.isInteger(n)&&n>0&&n<10000?n:1,columns:raw?.columns===2&&canPair(grade)?2:1}
}
function layoutInfo(v){
 if(!v)return null
 const grid=v.columns===2||!!v.grid||v.measured||v.v===2&&v.pages.some(p=>p.boxes.some(a=>a.k==='item'&&a.x>470&&a.w<480))
 return {native:v.v===3,grid:!!grid}
}
export function patternPaper(raw,grade,visual){
 const p=paperOf(raw,grade)
 if(!visual){delete p.useSource;return p}
 if(p.useSource===undefined)p.useSource=!!visual.profile||!layoutInfo(visual).grid||canPair(grade)
 if(p.useSource&&raw?.adjusted!==true)p.columns=layoutInfo(visual).grid&&canPair(grade)?2:1
 if(raw?.adjusted===true)p.adjusted=true
 return p
}
export function paperFields(raw,grade,esc,visual){
 const p=patternPaper(raw,grade,visual),can=canPair(grade)
 const option=visual?'<label class="checkline"><input type="checkbox" id="keepSource" '+(p.useSource?'checked ':'')+'><span>Usar o estilo do modelo</span></label><small id="sourceHint">A folha será composta do zero. As figuras acompanham as questões. Deixe a escola em branco para preencher à mão.</small>':''
 const choice=(group,value,active,label,disabled=false)=>'<label><input type="radio" name="'+group+'" value="'+value+'" '+(active?'checked ':'')+(disabled?'disabled ':'')+'><span>'+label+'</span></label>'
 return '<div class="paperSettings">'+option+'<div class="paperTop"><fieldset><legend>Quer cabeçalho?</legend><div class="paperSwitch">'+choice('head','yes',p.header,'Sim')+choice('head','no',!p.header,'Não')+'</div></fieldset><label class="paperNo"><span>Nº da atividade</span><input id="paperNumber" type="number" inputmode="numeric" min="1" max="9999" step="1" required value="'+p.number+'"></label></div>'+
 '<label id="schoolRow"><span>Nome da escola ou instituição de ensino</span><input id="schoolName" type="text" required maxlength="150" placeholder="Digite o nome da instituição" value="'+esc(p.school)+'" autocomplete="organization"></label>'+
 '<fieldset id="columnsRow"><legend>Distribuição das questões</legend><div class="paperSwitch">'+choice('cols',1,p.columns===1,'1 coluna')+choice('cols',2,p.columns===2,'2 colunas',!can)+'</div></fieldset>'+
 (can?'':'<small>2 colunas disponíveis a partir do 4º ano do Ensino Fundamental.</small>')+'</div>'
}
export function bindPaper(form,grade){
 const school=form.querySelector('#schoolName'),num=form.querySelector('#paperNumber'),head=()=>form.elements.head.value==='yes'
 const keep=form.querySelector('#keepSource'),source=()=>!!keep?.checked
 const toggle=()=>{
  if(keep){
   form.querySelector('#sourceHint').hidden=!source()
  }
  school.required=!source()
  school.disabled=!head();form.querySelector('#schoolRow').hidden=school.disabled
  school.setCustomValidity('')
 }
 if(keep)keep.onchange=toggle
 for(const radio of form.querySelectorAll('[name=head]'))radio.onchange=toggle
 school.oninput=()=>school.setCustomValidity('')
 toggle()
 return (check=true)=>{
  if(check&&!source()&&head()&&!school.value.trim()){school.setCustomValidity(school.placeholder);school.reportValidity();return null}
  const result=paperOf({...(keep?{useSource:source()}:{}),school:school.disabled?'':school.value,number:+num.value,columns:+form.elements.cols.value,header:head()},grade)
  if(keep)result.adjusted=true
  return result
 }
}
export function activityTitle(value){
 return value.replace(/^(?:atividade|actividad|worksheet|arbeitsblatt)\s*(?:n[ºo°.]?\s*)?\d+\s*[-–—:·|/]\s*/i,'').trim()||value
}

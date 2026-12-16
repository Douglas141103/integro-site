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
 return {header:raw?.header!==false,school:typeof raw?.school==='string'?raw.school.replace(/\s+/g,' ').trim().slice(0,150):'',number:Number.isInteger(n)&&n>0&&n<10000?n:1,columns:raw?.columns===2&&canPair(grade)?2:1}
}
export function paperFields(raw,grade,esc){
 const p=paperOf(raw,grade),can=canPair(grade)
 const choice=(group,value,active,label,disabled=false)=>'<label><input type="radio" name="'+group+'" value="'+value+'" '+(active?'checked ':'')+(disabled?'disabled ':'')+'><span>'+label+'</span></label>'
 return '<div class="paperSettings"><div class="paperTop"><fieldset><legend>Quer cabeçalho?</legend><div class="paperSwitch">'+choice('head','yes',p.header,'Sim')+choice('head','no',!p.header,'Não')+'</div></fieldset><label class="paperNo"><span>Nº da atividade</span><input id="paperNumber" type="number" inputmode="numeric" min="1" max="9999" step="1" required value="'+p.number+'"></label></div>'+
 '<label id="schoolRow"><span>Nome da escola ou instituição de ensino</span><input id="schoolName" type="text" required maxlength="150" placeholder="Digite o nome da instituição" value="'+esc(p.school)+'" autocomplete="organization"></label>'+
 '<fieldset><legend>Distribuição das questões</legend><div class="paperSwitch">'+choice('cols',1,p.columns===1,'1 coluna')+choice('cols',2,p.columns===2,'2 colunas',!can)+'</div></fieldset>'+
 (can?'':'<small>2 colunas disponíveis a partir do 4º ano do Ensino Fundamental.</small>')+'</div>'
}
export function bindPaper(form,grade){
 const school=form.querySelector('#schoolName'),num=form.querySelector('#paperNumber'),head=()=>form.elements.head.value==='yes'
 const toggle=()=>{
  school.disabled=!head();form.querySelector('#schoolRow').hidden=school.disabled
  school.setCustomValidity('')
 }
 for(const radio of form.querySelectorAll('[name=head]'))radio.onchange=toggle
 school.oninput=()=>school.setCustomValidity('')
 toggle()
 return (check=true)=>{
  if(check&&head()&&!school.value.trim()){school.setCustomValidity(school.placeholder);school.reportValidity();return null}
  return paperOf({school:head()?school.value:'',number:+num.value,columns:+form.elements.cols.value,header:head()},grade)
 }
}
export function activityTitle(value){
 return value.replace(/^(?:atividade|actividad|worksheet|arbeitsblatt)\s*(?:n[ºo°.]?\s*)?\d+\s*[-–—:·|/]\s*/i,'').trim()||value
}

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
 return {...(typeof raw?.useSource==='boolean'?{useSource:raw.useSource}:{}),header:raw?.header!==false,school:typeof raw?.school==='string'?raw.school.replace(/\s+/g,' ').trim().slice(0,150):'',number:Number.isInteger(n)&&n>0&&n<10000?n:1,columns:raw?.columns===2&&canPair(grade)?2:1}
}
function layoutInfo(v){
 if(v?.v===3)return {native:true,head:{field:v.pages[0].boxes.some(b=>b.k==='school')},grid:v.columns===2}
 if(v?.v!==2)return v
 const boxes=v.pages.flatMap(p=>p.boxes)
 const field=boxes.some(b=>b.k==='school')
 const head=field||v.pages.some(p=>p.header)?{field}:null
 const grid=v.columns===2||v.pages.some(p=>p.boxes.some(a=>a.k==='item'&&p.boxes.some(b=>b.k==='item'&&a.x+a.w<=b.x+5&&Math.abs(a.y-b.y)<40)))
 return {head,grid}
}
export function patternPaper(raw,grade,visual){
 visual=layoutInfo(visual)
 const p=paperOf(raw,grade)
 if(!visual){delete p.useSource;return p}
 if(p.useSource===undefined){p.header=!!visual.head;p.school='';p.useSource=true}
 if(visual.grid&&!canPair(grade))p.useSource=false
 if(p.useSource)p.columns=visual.grid?2:1
 return p
}
export function paperFields(raw,grade,esc,visual){
 const p=patternPaper(raw,grade,visual),can=canPair(grade)
 visual=layoutInfo(visual)
 const enabled=visual&&(!visual.grid||can)
 const option=enabled?'<label class="checkline"><input type="checkbox" id="keepSource" '+(p.useSource?'checked ':'')+'data-columns="'+(visual.grid?2:1)+'" data-field="'+(visual.head?.field?'yes':'no')+'" data-header="'+(visual.native?'fixed':visual.head?'yes':'no')+'"><span>'+(visual.native?'Manter o arquivo do Word':'Manter layout do PDF')+'</span></label><small id="sourceHint">'+(visual.native?'A cópia do Word mantém as seções e o cabeçalho originais.':visual.grid?'Grade de duas colunas e espaços do arquivo original.':'Posições e espaços do arquivo original.')+(visual.head?.field?' Deixe o nome da escola em branco para preencher à mão.':'')+'</small>':visual?'<small>Este modelo tem duas colunas. Para esta turma, a folha usará uma coluna.</small>':''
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
   form.querySelector('#columnsRow').hidden=source()
   form.querySelector('#sourceHint').hidden=!source()
   form.querySelector('[name=head]').closest('fieldset').hidden=source()&&keep.dataset.header!=='yes'
  }
  school.required=!source()
  school.disabled=!head()||source()&&keep.dataset.field==='no';form.querySelector('#schoolRow').hidden=school.disabled
  school.setCustomValidity('')
 }
 if(keep)keep.onchange=toggle
 for(const radio of form.querySelectorAll('[name=head]'))radio.onchange=toggle
 school.oninput=()=>school.setCustomValidity('')
 toggle()
 return (check=true)=>{
  if(check&&!source()&&head()&&!school.value.trim()){school.setCustomValidity(school.placeholder);school.reportValidity();return null}
  return paperOf({...(keep?{useSource:source()}:{}),school:school.disabled?'':school.value,number:+num.value,columns:source()?+keep.dataset.columns:+form.elements.cols.value,header:head()&&(!source()||keep.dataset.header!=='no')},grade)
 }
}
export function activityTitle(value){
 return value.replace(/^(?:atividade|actividad|worksheet|arbeitsblatt)\s*(?:n[ºo°.]?\s*)?\d+\s*[-–—:·|/]\s*/i,'').trim()||value
}

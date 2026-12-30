import {el,btn,box,row,note,notice,select,field,fold} from './ui22.js'
const models={exemplo:'Exemplos concretos',visual:'Esquemas visuais',passos:'Passo a passo'}
const def=()=>({topics:[],styles:{},mode:'auto'})
export function style22(store){
 const p=store.get('study',null)
 if(!p)return
 if(models[p.mode])return p.mode
 const best=Object.keys(models).filter(k=>p.styles[k]?.n).sort((a,b)=>{
  const score=s=>(p.styles[s].ok+1)/(p.styles[s].n+2)
  return score(b)-score(a)
 })
 return best[0]
}
function record(ctx,d,q,first,style,completed=true){
 if(!ctx.owner)return
 const p=ctx.store.get('study',null)
 if(!p)return
 let topic=p.topics.find(t=>fold(t.name)===fold(d.titulo))
 if(!topic)topic={name:d.titulo.slice(0,110),concepts:[]}
 if(d.antes.length||!topic.before)topic.before=d.antes
 if(d.depois.length||!topic.next)topic.next=d.depois
 p.topics=[topic,...p.topics.filter(t=>t!==topic)].slice(0,40)
 if(q){
  let k=topic.concepts.find(v=>fold(v.name)===fold(q.conceito))
  if(!k){k={name:q.conceito.slice(0,150),n:0,ok:0};topic.concepts.push(k)}
  if(completed){
   k.n++;k.ok+=+first;k.last=first
   if(style){const stats=p.styles[style]??={n:0,ok:0};stats.n++;stats.ok+=+first}
  }
  topic.concepts=topic.concepts.slice(-40)
 }
 try{ctx.store.set('study',p)}catch{ctx.toast('Sem espaço para atualizar a aprendizagem.')}
}
export function learning(p,ctx,d){
 if(!d){
  el(p,'h2','Estudo adaptativo')
  el(p,'p','Treine com três desafios. Se errar, tente uma pista, um exemplo ou um esquema antes de ver a resolução.')
  const subject=field(p,'Tema ou dúvida',ctx.x?.question?.slice(0,210)||'','area',380)
  btn(row(p),'Preparar estudo no chat',()=>ctx.ask('estudo22',subject.value.trim()||''),'xprimary')
  note(p,'Revise o tema e toque em Enviar. A geração usa a cota de texto. As tentativas e pistas funcionam no aparelho.')
  const b=box(p);el(b,'h3','Precisa de outra explicação?')
  for(const [k,v] of Object.entries(models))btn(b,v,()=>ctx.ask('tutor','Explique '+(subject.value.trim()||'o assunto anterior')+' de outro jeito, usando '+v.toLowerCase()+'. Faça uma pergunta curta para verificar se entendi.'),'xoption')
  if(ctx.x)btn(row(p),'Guardar tema na árvore',()=>{
   if(!ctx.owner||!ctx.store.get('study',null))return notice(p,'Ative o perfil na aba Minha árvore para salvar temas.')
   if(!subject.value.trim())return notice(p,'Digite um título para este tema.')
   record(ctx,{titulo:subject.value.trim(),antes:[],depois:[]})
   ctx.go('tree')
  })
  return
 }
 let index=0,hits=0,review=[],mistakes=0
 const prefs=()=>ctx.owner&&ctx.store.get('study',null)
 function paint(){
  p.replaceChildren();p.scrollTop=0
  const q=d.questoes[index],top=el(p,'div',null,'xhero')
  el(top,'small',q?'Desafio '+(index+1)+' de '+d.questoes.length:'Balanço do estudo','xeyebrow')
  el(top,'h2',d.titulo)
  if(!q){
   el(top,'p',hits+' de '+d.questoes.length+' acertos na primeira tentativa.')
   if(review.length){
    el(p,'h3','Vale revisar')
    for(const name of new Set(review))btn(row(p),name,()=>ctx.ask('estudo22','Pratique '+name+' com exemplos diferentes e dificuldade gradual.'))
   }
   if(d.depois.length){el(p,'h3','Próximos assuntos');for(const t of d.depois)btn(row(p),t,()=>ctx.ask('estudo22',t))}
   btn(row(p),'Praticar novamente',()=>{index=hits=mistakes=0;review=[];paint()},'xprimary')
   btn(row(p),'Minha árvore',()=>ctx.go('tree'));return
  }
  el(top,'p',q.conceito)
  const b=box(p);el(b,'h3',q.pergunta)
  let done=false,tries=0,help=false,style=style22(ctx.store)||'passos'
  const controls=row(b),hint=el(b),choices=el(b),status=el(b)
  function explain(k){
   style=k;help=true;hint.replaceChildren()
   const panel=el(hint,'div',null,'xcard')
   el(panel,'small',models[k],'xeyebrow')
   if(k==='visual'){
    for(const [i,s] of [q.conceito,q.pista,'Qual opção corresponde à pista?'].entries()){
     if(i)el(panel,'div','↓')
     el(panel,'strong',s)
    }
   }else el(panel,'p',k==='exemplo'?q.analogia:q.pista)
  }
  btn(controls,'Pista',()=>explain('passos'));btn(controls,'Analogia',()=>explain('exemplo'));btn(controls,'Esquema',()=>explain('visual'))
  if(mistakes>0){note(top,'Vamos mudar a estratégia. Comece com este apoio.');explain(style==='exemplo'?'visual':'exemplo')}
  else if(style22(ctx.store))explain(style)
  const options=q.opcoes.map((answer,i)=>btn(choices,'ABCD'[i]+') '+answer,button=>{
   if(done)return
   const ok=i===q.certa
   tries++
   if(!ok){
    button.classList.add('wrong');button.disabled=true
    if(tries===1){
     explain(style==='passos'&&!help?'passos':style==='exemplo'?'visual':'exemplo')
     notice(status,'Ainda não. Use o apoio acima e tente outra alternativa.')
     return
    }
   }
   done=true
   const first=ok&&tries===1
   if(first){hits++;mistakes=0}else{review.push(q.conceito);mistakes++}
   options.forEach(e=>e.disabled=true);options[q.certa].classList.add('right')
   status.replaceChildren()
   notice(status,(first?'Acertou. ':ok?'Acertou na segunda tentativa. ':'Confira a opção '+('ABCD'[q.certa])+'. ')+q.explicacao)
   record(ctx,d,q,first,help?style:null)
   if(!first)el(status,'p',q.analogia)
   el(status,'h4','Aplique a ideia');el(status,'p',q.transferencia)
   const nav=row(status)
   btn(nav,index+1<d.questoes.length?'Próximo desafio':'Ver balanço',()=>{index++;paint()},'xprimary')
   btn(nav,'Conversar com o tutor',()=>ctx.ask('tutor','Ajude-me a resolver por etapas, sem dar a resposta de imediato. '+q.transferencia))
   if(!first&&d.antes.length)btn(row(status),'Revisar a base',()=>ctx.ask('estudo22','Volte aos pré-requisitos de '+q.conceito+', especialmente '+d.antes.join(', ')+'.'))
   if(mistakes>=2)note(status,'Dois desafios com dificuldade. Uma revisão dos pré-requisitos pode ajudar.')
   status.scrollIntoView({block:'nearest'})
  },'xoption'))
  note(p,'Acompanhe seu progresso em Minha árvore se o perfil estiver ativo.')
 }
 paint()
}
export function tree(p,ctx){
 const state=ctx.owner&&ctx.store.get('study',null)
 const top=el(p,'div',null,'xhero')
 el(top,'small','Aprendizagem  /  Neste aparelho','xeyebrow')
 el(top,'h2',state?'Minha árvore':'Perfil desligado')
 el(top,'p','Ao ativar, você permite guardar temas, conceitos e resultados dos desafios neste aparelho. Só a preferência de explicação acompanha os próximos pedidos ao chat. O histórico da conversa continua separado.')
 if(!ctx.owner){note(p,'Entre em sua conta para ativar o perfil.');return}
 if(!state){btn(p,'Ativar perfil neste aparelho',()=>{ctx.store.set('study',def());ctx.go('tree')},'xprimary');return}
 const pref=select(p,'Formato de explicação',[['auto','Adaptar com os resultados'],...Object.entries(models)],state.mode)
 pref.onchange=()=>{state.mode=pref.value;ctx.store.set('study',state);ctx.go('tree')}
 note(p,'Preferência atual · '+(models[style22(ctx.store)]||'ainda sem resultados')+'. Você pode escolher outro formato a qualquer momento.')
 const metrics=row(p)
 for(const [k,t] of Object.entries(models)){
  const s=state.styles[k]||{n:0,ok:0}
  el(el(metrics,'div',t,'xmetric'),'strong',s.ok+' / '+s.n,'xkey')
 }
 note(p,'Acertos de primeira por formato de apoio utilizado. É uma indicação para os próximos estudos, sem diagnóstico de estilo de aprendizagem.')
 if(!state.topics.length)el(p,'p','Complete um desafio ou guarde um tema na aba Estudar para iniciar a árvore.')
 for(const t of state.topics){
  const b=box(p)
  el(b,'h3',t.name)
  const branch=el(b,'div',null,'xtree')
  for(const [title,items] of [['Pré-requisitos',t.before.map(name=>({name}))],['Prática',t.concepts],['Para avançar',t.next.map(name=>({name}))]]){
   if(!items.length)continue
   const g=el(branch,'div')
   el(g,'small',title,'xeyebrow')
   for(const s of items){
    const action=btn(row(g),s.name,()=>ctx.ask('estudo22','Pratique '+s.name+' no contexto de '+t.name+'.'))
    if(s.n){action.classList.add(s.last?'right':'wrong','xoption');note(g,(s.last?'Acertou':'Revisar')+' · '+s.ok+'/'+s.n+' de primeira')}
   }
  }
  const bar=row(b)
  btn(bar,'Estudar tema',()=>ctx.ask('estudo22',t.name))
  btn(bar,'Esquecer tema',()=>{state.topics=state.topics.filter(i=>i!==t);ctx.store.set('study',state);ctx.go('tree')})
 }
 btn(row(p),'Desativar e apagar progresso',()=>{
  if(confirm('Apagar todos os temas, resultados e preferências deste perfil local?')){ctx.store.set('study',null);ctx.go('tree')}
 },'xdanger')
}

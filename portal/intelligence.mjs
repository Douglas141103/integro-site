const $=s=>document.querySelector(s)
const button=$('button'),note=$('p'),name=$('b')
const phrases={
 'pt-BR':['Confirmar matrícula','Entre com a conta do responsável no Portal da Família para confirmar o vínculo.','Entrar no portal','Confirme somente se você reconhece esta conta do Intelligence. Vamos conferir a matrícula, o e-mail e a data de nascimento para liberar a franquia de aluno. A conta não terá acesso aos dados do portal.','Confirmar vínculo','Matrícula confirmada. Volte ao Intelligence e toque em “Já confirmei”.','Não foi possível confirmar. Verifique o cadastro, a conta do responsável e a matrícula. Se o link expirou, abra um novo pelo Intelligence.','Voltar ao Intelligence','Tentar novamente'],
 es:['Confirmar matrícula','Inicia sesión con la cuenta del responsable en el Portal de la Familia.','Entrar en el portal','Confirma solo si reconoces esta cuenta de Intelligence. Comprobaremos la matrícula, el correo y la fecha de nacimiento para habilitar la cuota de estudiante. La cuenta no tendrá acceso a los datos del portal.','Confirmar vínculo','Matrícula confirmada. Vuelve a Intelligence y pulsa «Ya confirmé».','No se pudo confirmar. Revisa los datos, la cuenta del responsable y la matrícula. Si el enlace caducó, solicita otro en Intelligence.','Volver a Intelligence','Reintentar'],
 de:['Einschreibung bestätigen','Melde dich mit dem Elternkonto im Familienportal an.','Zum Familienportal','Bestätige nur, wenn du dieses Intelligence-Konto kennst. Wir gleichen Einschreibung, E-Mail-Adresse und Geburtsdatum ab, um das Schülerkontingent freizuschalten. Das Konto erhält keinen Zugriff auf Portaldaten.','Verknüpfung bestätigen','Einschreibung bestätigt. Kehre zu Intelligence zurück und wähle „Schon bestätigt“.','Bestätigung fehlgeschlagen. Prüfe deine Daten, das Elternkonto und die Einschreibung. Fordere bei einem abgelaufenen Link einen neuen in Intelligence an.','Zurück zu Intelligence','Erneut versuchen'],
 en:['Confirm enrollment','Sign in with the guardian’s account in the Family Portal.','Sign in to the portal','Only confirm if you recognize this Intelligence account. We check enrollment, email and date of birth to activate the student allowance. This account will have no access to portal records.','Confirm account link','Enrollment confirmed. Go back to Intelligence and select “I’ve confirmed”.','Unable to confirm. Check the details, guardian account and enrollment. If the link expired, request a new one in Intelligence.','Back to Intelligence','Try again']
}
async function open(){
 const key='ii.school',value=location.hash.slice(1)||sessionStorage.getItem(key)||''
 history.replaceState(null,'',location.pathname)
 const [lang,account,code]=value.split('/')
 const t=Object.hasOwn(phrases,lang)?phrases[lang]:phrases['pt-BR']
 document.documentElement.lang=Object.hasOwn(phrases,lang)?lang:'pt-BR'
 $('h1').textContent=t[0];$('a').textContent=t[7];$('a').hidden=false
 if(!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(account||'')||!/^[0-9a-f]{64}$/.test(code||'')){note.textContent=t[6];return}
 sessionStorage.setItem(key,value)
 name.hidden=false;name.textContent='@'+account
 function action(label,callback){button.hidden=false;button.textContent=label;button.onclick=callback;button.disabled=false}
 try{
  const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm')
  const {url,anonKey}=window.INTEGRO_SUPABASE
  const portal=createClient(url,anonKey,{auth:{detectSessionInUrl:false}})
  const {data}=await portal.auth.getSession()
  if(!data?.session){
   note.textContent=t[1]
   action(t[2],()=>location.assign('/portal/index.html?next=%2Fportal%2Fintelligence.html'))
   return
  }
  note.textContent=t[3]
  action(t[4],async()=>{
   button.disabled=true
   try{
    const res=await portal.rpc('intelligence_family_confirm',{account_name:account,link_code:code})
    if(res.error||res.data!==true)throw Error()
    note.textContent=t[5];button.hidden=true;sessionStorage.removeItem(key)
   }catch{note.textContent=t[6];button.disabled=false}
  })
 }catch{note.textContent=t[6];action(t[8],()=>location.reload())}
}
open()

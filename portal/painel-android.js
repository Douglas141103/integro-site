(() => {
 'use strict';
 const prefix='#android-avisos-', storage='integro.android.vinculo';
 const hash=location.hash.slice(prefix.length);
 if(location.hash.startsWith(prefix)&&/^[a-f0-9]{64}$/.test(hash)){
   sessionStorage.setItem(storage,hash);
   history.replaceState(null,'',location.pathname+location.search+'#inicio');
 }
 window.iniciarAvisosAndroid=async db=>{
   const pendente=sessionStorage.getItem(storage);
   const area=document.getElementById('android-devices'), texto=area.querySelector('p');
   const ativar=area.querySelector('[data-vincular]'), remover=area.querySelector('[data-revogar]');
   async function atualizar(){
     const {data,error}=await db.rpc('painel_android_aparelhos',{p_revogar:false});
     if(error)return;
     const pedido=sessionStorage.getItem(storage);
     area.hidden=!pedido&&!data;
     ativar.hidden=!pedido;remover.hidden=!data;
     texto.textContent=pedido?'Confira se o código '+pedido.slice(0,6).toUpperCase()+' aparece no aplicativo que você abriu.':data+' '+(data===1?'aparelho vinculado.':'aparelhos vinculados.');
   }
   ativar.onclick=async()=>{
     ativar.disabled=true;
     try{
       const {error}=await db.rpc('painel_android_vincular',{p_hash:pendente});if(error)throw error;
       sessionStorage.removeItem(storage);await atualizar();texto.textContent='Aparelho vinculado. Volte ao aplicativo para receber os avisos.';
     }catch{texto.textContent='Vínculo indisponível. Abra os avisos no aplicativo e tente novamente.';}finally{ativar.disabled=false;}
   };
   remover.onclick=async()=>{
     if(!confirm('Desvincular todos os aparelhos Android da sua conta?'))return;
     const {error}=await db.rpc('painel_android_aparelhos',{p_revogar:true});
     if(error){texto.textContent='Falha ao desvincular. Tente novamente.';return;}
     sessionStorage.removeItem(storage);await atualizar();
   };
   await atualizar();
 };
})();

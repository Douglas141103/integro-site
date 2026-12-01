(() => {
  let port, ocupado=false;
  const aguardando=[];
  function enviar(msg){if(port)port.postMessage(msg);else aguardando.push(msg);}
  window.comandoPainel=enviar;
  window.addEventListener('message',e=>{
    if(e.data!=='integro-app'||!e.ports[0])return;
    port=e.ports[0];while(aguardando.length)port.postMessage(aguardando.shift());
  });
  document.addEventListener('DOMContentLoaded',()=>{
    document.querySelector('.mast .brand').onclick=e=>{e.preventDefault();document.querySelector('[data-view=inicio]').click();};
    document.getElementById('app-avisos').onclick=()=>enviar('avisos');
  });
  window.print=()=>enviar('imprimir');
  document.addEventListener('click',async e=>{
    const a=e.target.closest?.('a[download]');
    if(!a||!a.href.startsWith('blob:'+location.origin+'/'))return;
    e.preventDefault();
    if(ocupado)return;
    ocupado=true;
    try{
      const blob=await (await fetch(a.href)).blob();
      if(blob.size>24*1024*1024)throw Error('PDF maior que 24 MB.');
      const buf=new Uint8Array(await blob.arrayBuffer());
      if(String.fromCharCode(...buf.slice(0,5))!=='%PDF-')throw Error('PDF inválido.');
      enviar('pdf '+JSON.stringify({nome:a.download,tamanho:buf.length}));
      for(let offset=0;offset<buf.length;offset+=24576)
        enviar('dados '+btoa(String.fromCharCode(...buf.subarray(offset,offset+24576))));
      enviar('salvar');
    }catch(err){alert('Não foi possível salvar o arquivo. '+err.message);}finally{ocupado=false;}
  },true);
})();

(() => {
  'use strict';
  const readerBase='https://cdn.jsdelivr.net/npm/pdfjs-dist@5.6.205/build/';
  async function formatado(meta,texto){
    const {documento}=await import('./relatorio-institucional.mjs?v=despachos1');
    return new Blob([Uint8Array.from(atob(documento(meta,texto)),c=>c.charCodeAt(0))],{type:'application/pdf'});
  }
  async function exportReply(author,meeting,date,value) {
    const area=author==='Tecnologia e Desenvolvimento'?'tecnologia':author==='Finanças e Investimentos'?'financas':'gestao';
    const blob=await formatado({area,titulo:meeting,data:date},value);
    download(blob,author.replace(/[^\p{L}\d -]/gu,'')+' - '+meeting.replace(/[^\p{L}\d -]/gu,'').slice(0,60)+'.pdf');
  }
  function download(blob,name) {
    const url=URL.createObjectURL(blob), a=document.createElement('a');
    a.href=url; a.download=name; document.body.append(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  async function read(file) {
    if (file.size>2097152) throw new Error('O PDF deve ter até 2 MB.');
    if (!/\.pdf$/i.test(file.name) || await file.slice(0,5).text()!=='%PDF-') throw new Error('Escolha um arquivo PDF válido.');
    const bytes=new Uint8Array(await file.arrayBuffer());
    let binary='';
    for(let i=0;i<bytes.length;i+=32768) binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
    const base64=btoa(binary);
    let job,timer;
    async function extract() {
      const pdfjs=await import(readerBase+'pdf.min.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc=readerBase+'pdf.worker.min.mjs';
      job=pdfjs.getDocument({data:bytes,isEvalSupported:false,stopAtErrors:true,useSystemFonts:false});
      const pdf=await job.promise, pages=[];
      let length=0, partial=false;
      for(let page=1;page<=pdf.numPages;page++){
        if (page>12 || length>=5500) {partial=true;break;}
        const p=await pdf.getPage(page);
        const {items}=await p.getTextContent();
        const value=items.map(item=>item.str||'').join(' ').trim(); p.cleanup();
        if (!value) continue;
        const line='Pág. '+page+' — '+value;
        pages.push(line.slice(0,5500-length)); length+=line.length+1; if(length>5501)partial=true;
      }
      if (!pages.length) return '';
      return pages.join('\n')+(partial?'\n[Leitura parcial do documento.]':'');
    }
    let trecho='';
    try {trecho=await Promise.race([extract(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Tempo de leitura esgotado')),15000);})]);}
    catch { /* A gestão ainda pode compartilhar e baixar o original. */ }
    finally {clearTimeout(timer); if(job) await job.destroy().catch(()=>{});}
    return {base64,trecho,nome:file.name.slice(0,-4).slice(0,146)+'.pdf'};
  }
  window.SalaPDF={read,download,exportReply,formatado};
})();

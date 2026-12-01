// PDF A4 with standard WinAnsi fonts. Text and link targets are escaped separately.
const special={'€':128,'…':133,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'→':62,'−':45};
function literal(value) {
  let out='';
  for(const ch of String(value).normalize('NFC')){
    const n=special[ch] ?? ch.codePointAt(0);
    if(n<32)out+=' '; else if(n>255)out+='?'; else if(n>126)out+='\\'+n.toString(8).padStart(3,'0');
    else out+=(ch==='\\'||ch==='('||ch===')'?'\\':'')+String.fromCharCode(n);
  }
  return '('+out+')';
}
function wrap(text,n){
  const lines=[];let current='';
  for(const word of text.split(/\s+/)){
    if(current && current.length+word.length+1>n){lines.push(current);current='';}
    let tail=word;while(tail.length>n){lines.push(tail.slice(0,n));tail=tail.slice(n);}
    current+=(current?' ':'')+tail;
  }
  if(current || !lines.length)lines.push(current);return lines;
}
export function documento(job,answer){
  const objects=[null,null,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  const add=x=>(objects.push(x),objects.length), pages=[];let ops,links,y;
  const draw=(s,x,y,size,bold=false)=>ops.push('BT /F'+(bold?2:1)+' '+size+' Tf 1 0 0 1 '+x+' '+y+' Tm '+literal(s)+' Tj ET');
  function page(){ops=[];links=[];pages.push({ops,links});y=772;
    draw('INSTITUTO INTEGRO  /  '+(job.area==='financas'?'Finanças e Investimentos':'Tecnologia e Desenvolvimento'),42,804,10,true);
    ops.push('0.12 0.32 0.25 RG 42 790 m 553 790 l S');}
  const space=n=>{if(y-n<55)page();};
  function line(s,bold=false,size=11,url=null){
    for(const l of wrap(s,Math.floor(770/size))){space(size+5);draw(l,42,y,size,bold);
      if(url)links.push(add('<< /Type /Annot /Subtype /Link /Rect [42 '+(y-3)+' 552 '+(y+size)+'] /Border [0 0 0] /A << /S /URI /URI '+literal(url)+' >> >>'));
      y-=size+5;}
  }
  page();line('Protocolo '+job.numero+'  ·  Versão '+job.versao,true,10);line(job.titulo,true,17);y-=8;
  const clean=s=>s.replace(/\*\*|__/g,'').replace(/\*([^*]+)\*/g,'$1');
  for(const raw of answer.split(/\r?\n/)){
    if(!raw.trim()){y-=5;continue;}
    if(/^\s*\|?\s*:?-{3,}[-:|\s]*$/.test(raw))continue;
    const isHeading=/^#{1,6}\s|^\*\*[^*]+\*\*$/.test(raw);
    const l=clean(raw.replace(/^#{1,6}\s*/,''));
    if(l.trim().startsWith('|')){
      const cells=l.trim().replace(/^\||\|$/g,'').split('|').map(c=>c.trim());
      const w=510/cells.length, rows=cells.map(c=>wrap(c,Math.max(4,Math.floor(w/5.7)-2)));
      for(let i=0;i<Math.max(...rows.map(r=>r.length));i++){space(14);rows.forEach((r,j)=>draw(r[i]||'',44+j*w,y,9));y-=14;}
      ops.push('0.82 G 42 '+(y+8)+' m 552 '+(y+8)+' l S');continue;
    }
    line(l,isHeading,isHeading?13:11);
  }
  if(job.fontes?.length){space(48);y-=10;line('Fontes consultadas',true,13);
    job.fontes.forEach((f,i)=>{if(/^https?:\/\//i.test(f.url)){line('['+(i+1)+'] '+f.titulo,false,10,f.url);line(new URL(f.url).hostname,false,9,f.url);}});}
  const kids=[];
  pages.forEach((p,i)=>{ops=p.ops;draw((i+1)+' / '+pages.length,508,30,9);
    const stream=ops.join('\n'),contents=add('<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream');
    kids.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+contents+' 0 R /Annots ['+p.links.map(n=>n+' 0 R').join(' ')+'] >>'));});
  objects[0]='<< /Type /Catalog /Pages 2 0 R >>';objects[1]='<< /Type /Pages /Kids ['+kids.map(n=>n+' 0 R').join(' ')+'] /Count '+kids.length+' >>';
  let out='%PDF-1.4\n',offsets=[0];objects.forEach((v,i)=>{offsets.push(out.length);out+=(i+1)+' 0 obj\n'+v+'\nendobj\n';});
  const xref=out.length;out+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
  return btoa(out);
}

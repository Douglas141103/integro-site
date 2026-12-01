import marca from './marca-relatorio.mjs';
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
const palettes={
 financas:{nome:'Finanças e Investimentos',cover:'0.071 0.243 0.204',accent:'0.031 0.408 0.400',tint:'0.925 0.957 0.941'},
 tecnologia:{nome:'Tecnologia e Desenvolvimento',cover:'0.443 0.094 0.165',accent:'0.635 0.118 0.204',tint:'0.987 0.953 0.957'},
 juridico:{nome:'Apoio Jurídico e Governança',cover:'0.13 0.18 0.32',accent:'0.20 0.29 0.49',tint:'0.92 0.94 0.97'},
 qualidade:{nome:'Qualidade e Melhoria Contínua',cover:'0.10 0.27 0.23',accent:'0.17 0.38 0.31',tint:'0.92 0.95 0.93'},
 pedagogico:{nome:'Pedagógico',setor:'Coordenação Pedagógica',cover:'0.27 0.18 0.30',accent:'0.40 0.29 0.43',tint:'0.96 0.93 0.96'},
 secretaria_geral:{nome:'Secretaria-Geral',setor:'Secretaria-Geral',cover:'0.18 0.22 0.25',accent:'0.24 0.31 0.36',tint:'0.93 0.95 0.96'}
};
const ink='0.12 0.16 0.17',gray='0.31 0.35 0.36',white='1 1 1';
const fonts=['Helvetica','Helvetica-Bold','Helvetica-Oblique','Helvetica-BoldOblique'];
// Standard Helvetica widths, in 1/1000 em, indexed from ASCII space to ~.
const widths=[
[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],
[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584]
];
function measure(txt,size,font=0){
 let sum=0;for(const ch of txt.normalize('NFD').replace(/[\u0300-\u036f]/g,''))sum+=widths[font%2][ch.charCodeAt(0)-32]??(ch==='—'?1000:600);
 return sum*size/1000;
}
function runs(s,font=0){
 const substitutes={'⅓':'1/3','⅔':'2/3','≈':'aprox. ','≤':'<=','≥':'>=','≠':'!=','→':' -> ','⇒':' => ','−':'-'};
 const normalized=String(s).replace(/(\d)([⅓⅔])/g,'$1 $2').replace(/[⅓⅔≈≤≥≠→⇒−]/g,c=>substitutes[c]);
 const tokens=normalized.split(/(\*\*[^*]+\*\*|\*[^*]+\*|__[^_]+__|`[^`]+`)/g);
 return tokens.filter(Boolean).map(t=>t.startsWith('**')||t.startsWith('__')?{s:t.slice(2,-2),f:1}:t.startsWith('*')&&t.endsWith('*')?{s:t.slice(1,-1),f:font%2?3:2}: {s:t.replace(/^`|`$/g,''),f:font});
}
function wrap(txt,width,size,font=0){
 const rows=[[]];let used=0,blank=false;
 for(const {s,f} of runs(txt,font))for(const word of s.split(/(\s+)/).filter(Boolean)){
  if(/^\s+$/.test(word)){blank=true;continue;}
  let row=rows.at(-1),gap=blank&&row.length?' ':'';
  if(used&&used+measure(gap+word,size,f)>width){rows.push(row=[]);used=0;gap='';}
  let part=gap;
  for(const c of word){if(part && used+measure(part+c,size,f)>width){row.push({s:part,f});rows.push(row=[]);used=0;part='';}part+=c;}
  row.push({s:part,f});used+=measure(part,size,f);blank=false;
 }
 return rows;
}
export function documento(job,answer){
 const p=palettes[job.area]||{...palettes.financas,nome:job.area==='direcao'?'Direção':'Gestão'};
 const objects=[null,null,...fonts.map(n=>'<< /Type /Font /Subtype /Type1 /BaseFont /'+n+' /Encoding /WinAnsiEncoding >>')];
 const add=x=>(objects.push(x),objects.length),pages=[];let ops,links,y;
 const jpg=atob(marca),logo=add('<< /Type /XObject /Subtype /Image /Width 365 /Height 150 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.length+' >>\nstream\n'+jpg+'\nendstream');
 const draw=(s,x,base,size,font=0,color=ink)=>ops.push('BT '+color+' rg /F'+(font+1)+' '+size+' Tf 1 0 0 1 '+x.toFixed(2)+' '+base.toFixed(2)+' Tm '+literal(s)+' Tj ET');
 const rect=(x,base,w,h,c)=>ops.push(c+' rg '+[x,base,w,h].join(' ')+' re f');
 const rule=(x,base,w,c)=>rect(x,base,w,.65,c);
 const right=(s,x,base,size,font=0,color=gray)=>draw(s,x-measure(s,size,font),base,size,font,color);
 const runLine=(row,x,base,size,color)=>{for(const r of row){draw(r.s,x,base,size,r.f,color);x+=measure(r.s,size,r.f);}};
 const ref=job.numero?'Protocolo '+job.numero+' · Versão '+job.versao:'Relatório de reunião';
 const stamp=job.data||new Intl.DateTimeFormat('pt-BR',{dateStyle:'long',timeZone:'America/Manaus'}).format(new Date());
 function page(cover=false){
  ops=[];links=[];pages.push({ops,links});y=762;
  if(cover)return;
  rect(0,834,595,8,p.accent);draw('INSTITUTO INTEGRO',40,805,8.5,1,p.accent);right(p.nome.toLocaleUpperCase('pt-BR'),555,805,8);
  rule(40,46,515,'0.82 0.85 0.84');draw('Manaus  /  '+ref,40,29,8,0,gray);
 }
 const space=h=>{if(y-h<59)page();};
 page(true);rect(0,0,595,600,p.cover);ops.push('q 218 0 0 89.59 46 691.41 cm /Marca Do Q');
 draw((p.setor||((palettes[job.area]?'Coordenação de ':'')+p.nome)).toLocaleUpperCase('pt-BR'),46,651,9.2,1,p.accent);
 rect(46,545,52,5,'0.70 0.76 0.22');
 const title=String(job.titulo||p.nome).toLocaleUpperCase('pt-BR');
 let size=35,lines=wrap(title,500,size,1);while(lines.length>5&&size>20)lines=wrap(title,500,--size,1);
 let cy=477;for(const row of lines){runLine(row,46,cy,size,white);cy-=size*1.18;}
 draw(ref,46,cy-8,20,0,white);rule(46,99,508,'0.48 0.56 0.53');draw('Instituto Integro',46,68,9,1,white);right('Manaus, '+stamp,554,68,9,0,white);
 page();
 function paragraph(s,{font=0,size=10.7,color=ink,url=null}={}){
  for(const row of wrap(s,514,size,font)){space(16);runLine(row,40,y,size,color);
   if(url)links.push(add('<< /Type /Annot /Subtype /Link /Rect [40 '+(y-3)+' 555 '+(y+size)+'] /Border [0 0 0] /A << /S /URI /URI '+literal(url)+' >> >>'));y-=size*1.5;}
  y-=3;
 }
 function heading(s){space(49);y-=5;paragraph(s,{font:1,size:14,color:p.accent});}
 function table(rows){
  const cols=rows[0].length;
  if(cols>7){rows.slice(1).forEach(r=>{for(let j=0;j<cols;j++)paragraph('**'+rows[0][j]+'**  '+(r[j]||''));});return;}
  const weights=Array.from({length:cols},(_,c)=>Math.min(38,Math.max(12,...rows.map(r=>(r[c]||'').length))));
  const total=weights.reduce((a,b)=>a+b,0),w=weights.map(n=>515*n/total),size=cols>5?8:9.2,leading=size*1.38;
  const make=(r,isHead)=>w.map((n,i)=>wrap(r[i]||'',n-12,size,isHead?1:0));
  function paint(cells,start,count,fill,color){const h=count*leading+10;rect(40,y-h,515,h,fill);let x=40;
   cells.forEach((lines,i)=>{lines.slice(start,start+count).forEach((row,j)=>runLine(row,x+6,y-size-5-j*leading,size,color));x+=w[i];});y-=h;}
  const header=make(rows[0],true),len=c=>Math.max(...c.map(x=>x.length));
  // Very long headers become a labelled list to keep each page readable.
  if(len(header)>16){rows.forEach(r=>paragraph(r.join(' · ')));return;}
  const head=()=>paint(header,0,len(header),p.accent,white);
  space(len(header)*leading+65);head();
  for(let i=1;i<rows.length;i++){const cells=make(rows[i],false),n=len(cells);let start=0;
   if(n*leading+10<=500 && y-(n*leading+10)<60){page();head();}
   while(start<n){let available=Math.floor((y-70)/leading);if(available<1){page();head();available=Math.floor((y-70)/leading);}
    const count=Math.min(n-start,available);paint(cells,start,count,i%2?p.tint:white,ink);start+=count;}
  }
  rule(40,y,515,p.accent);y-=17;
 }
 const source=String(answer).split(/\r?\n/),split=s=>s.trim().replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(c=>c.trim().replace(/\\\|/g,'|'));
 draw(ref.toLocaleUpperCase('pt-BR'),40,y,9,1,p.accent);y-=31;
 let first=true;
 for(let i=0;i<source.length;i++){
  const raw=source[i].trim();if(!raw){y-=3;continue;}
  if(raw.includes('|')&&source[i+1]?.includes('|')&&split(source[i+1]).every(c=>/^:?-{3,}:?$/.test(c))){
   const rows=[split(raw)];i++;while(i+1<source.length&&source[i+1].includes('|')&&split(source[i+1]).length===rows[0].length)rows.push(split(source[++i]));table(rows);first=false;continue;
  }
  const match=raw.match(/^#{1,6}\s+(.+)$/);
  if(first){paragraph(match?match[1]:job.titulo,{size:21});first=false;if(match)continue;}
  if(match||/^\*\*[^*]+\*\*$/.test(raw))heading(match?match[1]:raw.slice(2,-2));else paragraph(raw.replace(/^[-*] /,'• '));
 }
 if(job.fontes?.length){heading('Fontes consultadas');job.fontes.forEach((f,i)=>{try{const url=new URL(f.url);if(!['https:','http:'].includes(url.protocol))return;
  space(32);paragraph('['+(i+1)+'] '+f.titulo+' · '+url.hostname,{size:9.3,color:p.accent,url:url.href});}catch{}});}
 const kids=[];
 pages.forEach((pg,i)=>{ops=pg.ops;if(i)right((i+1)+' / '+pages.length,555,29,8,1,p.accent);
  const stream=ops.join('\n'),contents=add('<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream');
  kids.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> /XObject << /Marca '+logo+' 0 R >> >> /Contents '+contents+' 0 R /Annots ['+pg.links.map(n=>n+' 0 R').join(' ')+'] >>'));});
  objects[0]='<< /Type /Catalog /Pages 2 0 R >>';objects[1]='<< /Type /Pages /Kids ['+kids.map(n=>n+' 0 R').join(' ')+'] /Count '+kids.length+' >>';
  let out='%PDF-1.4\n',offsets=[0];objects.forEach((v,i)=>{offsets.push(out.length);out+=(i+1)+' 0 obj\n'+v+'\nendobj\n';});
  const xref=out.length;out+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
  return btoa(out);
}

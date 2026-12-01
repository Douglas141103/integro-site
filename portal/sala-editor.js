(() => {
  'use strict';
  const el = (tag, text) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  function inline(line) {
    const parts = [], pattern = /(\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|(?:^|(?<=\s))_[^_\n]+_(?=\s|[.,!?)]|$)|`[^`\n]+`)/g;
    let offset = 0;
    for (const match of line.matchAll(pattern)) {
      if (match.index > offset) parts.push({text:line.slice(offset,match.index)});
      const token = match[0], bold = token.startsWith('**') || token.startsWith('__');
      const both=token.startsWith('***');
      const n = both ? 3 : bold ? 2 : 1;
      parts.push({text:token.slice(n,-n), style:both ? 'both' : bold ? 'strong' : token.startsWith('`') ? 'code' : 'em'});
      offset = match.index + token.length;
    }
    if (offset < line.length) parts.push({text:line.slice(offset)});
    return parts;
  }
  const cells = line => line.trim().replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(s => s.trim().replace(/\\\|/g,'|'));
  function blocks(value) {
    const lines = String(value || '').replace(/\r\n?/g,'\n').split('\n'), out = [];
    for (let i=0;i<lines.length;i++) {
      const line = lines[i], next = lines[i+1];
      if (!line.trim()) continue;
      if (line.includes('|') && next?.includes('|')) {
        const head = cells(line), rule = cells(next);
        if (head.length === rule.length && rule.every(c=>/^:?-{3,}:?$/.test(c))) {
          const rows = [head]; i++;
          while (i+1 < lines.length && lines[i+1].includes('|') && cells(lines[i+1]).length === head.length) rows.push(cells(lines[++i]));
          out.push({type:'table',rows}); continue;
        }
      }
      const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+)$/);
      if (heading) { out.push({type:'heading',text:heading[2]}); continue; }
      const list = line.match(/^\s*(?:([-*+])|(\d+)[.)])\s+(.+)$/);
      if (list) {
        const type = list[1] ? 'ul' : 'ol', prev = out.at(-1);
        if (prev?.type===type && lines[i-1]?.trim()) prev.items.push(list[3]);
        else out.push({type,items:[list[3]],start:Number(list[2] || 1)});
      } else out.push({type:'p',text:line});
    }
    return out;
  }
  function formatted(node, line) {
    for (const part of inline(line)) {
      if(part.style==='both'){const bold=el('strong');bold.append(el('em',part.text));node.append(bold);}
      else node.append(part.style ? el(part.style,part.text) : document.createTextNode(part.text));
    }
    return node;
  }
  function render(value) {
    const box = el('div'); box.className='rich-text';
    for (const block of blocks(value)) {
      if (block.type==='table') {
        const wrap=el('div'), table=el('table'), head=el('thead'), body=el('tbody');
        wrap.className='table-scroll'; wrap.tabIndex=0; wrap.setAttribute('aria-label','Tabela');
        block.rows.forEach((row,i)=>{
          const tr=el('tr');
          row.forEach(c=>{const cell=formatted(el(i?'td':'th'),c); if (!i) cell.scope='col'; tr.append(cell);});
          (i?body:head).append(tr);
        });
        table.append(head,body); wrap.append(table); box.append(wrap);
      } else if (block.items) {
        const list=el(block.type); if (block.type==='ol') list.start=block.start;
        block.items.forEach(s=>list.append(formatted(el('li'),s))); box.append(list);
      } else box.append(formatted(el(block.type==='heading'?'h4':'p'),block.text));
    }
    return box;
  }
  function pdfDefinition(title,subtitle,value) {
    const runs = s=>inline(s).map(p=>({text:p.text,...(p.style==='both'?{bold:true,italics:true}:p.style==='strong'?{bold:true}:p.style==='em'?{italics:true}:{})}));
    const content=[{text:'INSTITUTO INTEGRO',fontSize:10,bold:true,color:'#245a46'},{text:title,fontSize:20,bold:true,margin:[0,10,0,4]},{text:subtitle,color:'#53655e',margin:[0,0,0,16]}];
    for (const b of blocks(value)) {
      if (b.rows) {
        if (b.rows[0].length>6) {
          // Preserve every column in a readable, stacked layout on A4.
          b.rows.slice(1).forEach(row=>content.push({stack:row.map((cell,j)=>({text:[{text:b.rows[0][j]+' · ',bold:true},...runs(cell)]})),margin:[0,3,0,6]}));
          if (b.rows.length===1) content.push({text:b.rows[0].join(' · ')});
        } else content.push({table:{headerRows:1,widths:b.rows[0].map(()=>'*'),body:b.rows.map((row,i)=>row.map(s=>({text:runs(s),bold:i===0,fillColor:i===0?'#dfede4':null})))},layout:'lightHorizontalLines',margin:[0,4,0,9]});
      } else if (b.items) content.push({[b.type]:b.items.map(s=>({text:runs(s)})),start:b.start,margin:[0,2,0,6]});
      else content.push({text:runs(b.text),fontSize:b.type==='heading'?14:11,bold:b.type==='heading',margin:[0,b.type==='heading'?8:0,0,5]});
    }
    return {info:{title,author:'Instituto Integro'},pageSize:'A4',pageMargins:[42,44,42,46],defaultStyle:{fontSize:11,lineHeight:1.2,color:'#18372d'},content,
      footer:(n,total)=>({text:n+' / '+total,alignment:'right',fontSize:9,margin:[0,10,42,0]})};
  }
  function tool(text, label, fn) {
    const b=el('button',text); b.type='button'; b.className='plain'; b.title=label; b.setAttribute('aria-label',label); b.onclick=fn; return b;
  }
  function install(field) {
    const bar=el('div'), preview=el('div');
    bar.className='edit-tools'; bar.setAttribute('role','group'); bar.setAttribute('aria-label','Formatação de '+(field.labels[0]?.textContent || 'texto'));
    preview.hidden=true; preview.className='edit-preview'; field.before(bar); field.after(preview);
    const refresh=()=>{if (!preview.hidden) preview.replaceChildren(render(field.value || 'O texto formatado aparecerá aqui.'));};
    function insert(before,after,sample,block=false,replaceSelection=false) {
      const a=field.selectionStart,b=field.selectionEnd;
      const prefix=block && a && field.value[a-1]!=='\n'?'\n':'';
      const suffix=block && b<field.value.length && field.value[b]!=='\n'?'\n':'';
      const value=replaceSelection ? sample : field.value.slice(a,b) || sample, addition=prefix+before+value+after+suffix;
      if (field.maxLength>=0 && field.value.length-(b-a)+addition.length>field.maxLength) { field.setCustomValidity('O texto ultrapassa o limite deste campo.');field.reportValidity();field.setCustomValidity('');return; }
      field.setRangeText(addition,a,b,'end'); field.focus();
      const start=a+prefix.length+before.length; field.setSelectionRange(start,start+value.length);
      field.dispatchEvent(new Event('input',{bubbles:true}));
    }
    function emphasis(marker) {
      const a=field.selectionStart,b=field.selectionEnd;
      const left=field.value.slice(0,a).match(/\*+$/)?.[0].length || 0;
      const right=field.value.slice(b).match(/^\*+/)?.[0].length || 0;
      const count=Math.min(left,right), n=marker.length;
      if(a<b && (n===2?count>=2:count%2===1)){
        const text=field.value.slice(a,b);field.setRangeText(text,a-n,b+n,'select');field.focus();field.dispatchEvent(new Event('input',{bubbles:true}));
      } else insert(marker,marker,'texto');
    }
    const bold=()=>emphasis('**'), italic=()=>emphasis('*');
    const b=tool('N','Negrito (Ctrl+B)',bold), i=tool('I','Itálico (Ctrl+I)',italic);
    i.style.fontStyle='italic';
    const toggle=tool('Prévia','Mostrar ou ocultar prévia formatada',()=>{
      preview.hidden=!preview.hidden; toggle.setAttribute('aria-pressed',String(!preview.hidden)); refresh();
    }); toggle.setAttribute('aria-pressed','false');
    bar.append(b,i,tool('Título','Inserir título',()=>insert('## ','','Título',true)),tool('Lista','Inserir item de lista',()=>insert('- ','','Item',true)),
      tool('Tabela','Inserir ou editar tabela',()=>{
        const dialog=document.getElementById('table-dialog'), form=dialog.querySelector('form');
        const grid=document.getElementById('table-grid'), cols=form.elements.colunas, rows=form.elements.linhas;
        let from=field.selectionStart, to=field.selectionEnd, values=[];
        const lines=field.value.split('\n'), cursor=field.value.slice(0,from).split('\n').length-1;
        if(lines[cursor].includes('|')){
          let first=cursor,last=cursor;
          while(first>0 && lines[first-1].includes('|'))first--;
          while(last+1<lines.length && lines[last+1].includes('|'))last++;
          const region=lines.slice(first,last+1).join('\n'), parsed=blocks(region);
          if(parsed.length===1 && parsed[0].type==='table' && parsed[0].rows[0].length<=6 && parsed[0].rows.length<=13){
            values=parsed[0].rows; from=lines.slice(0,first).reduce((n,l)=>n+l.length+1,0); to=from+region.length;
          }
        }
        form.reset();cols.value=values[0]?.length || 2;rows.value=values.length?Math.max(1,values.length-1):2;
        function draw(){
          if(!cols.checkValidity()||!rows.checkValidity())return;
          const table=el('table');
          for(let r=0;r<=Number(rows.value);r++){
            const tr=el('tr');
            for(let c=0;c<Number(cols.value);c++){
              const cell=el(r?'td':'th'), input=el('input');
              const label=r?'Linha '+r+', coluna '+(c+1):'Cabeçalho '+(c+1);
              input.setAttribute('aria-label',label);input.placeholder=r?'Dado':'Coluna '+(c+1);
              input.value=values[r]?.[c] || '';input.oninput=()=>{(values[r] ||= [])[c]=input.value;};
              cell.append(input);tr.append(cell);
            }
            table.append(tr);
          }
          grid.replaceChildren(table);
        }
        rows.oninput=cols.oninput=draw;draw();
        form.onsubmit=event=>{
          event.preventDefault();
          const width=Number(cols.value),height=Number(rows.value);
          const row=cells=>'| '+cells.join(' | ')+' |', output=[];
          for(let r=0;r<=height;r++){
            output.push(row(Array.from({length:width},(_,c)=>(values[r]?.[c] || (r?'':'Coluna '+(c+1))).replace(/\|/g,'\\|'))));
            if(!r)output.push(row(Array(width).fill('---')));
          }
          dialog.close();field.setSelectionRange(from,to);insert('','',output.join('\n'),true,true);
        };dialog.showModal();
      }),toggle);
    field.addEventListener('input',refresh);
    field.form?.addEventListener('reset',()=>{preview.hidden=true;toggle.setAttribute('aria-pressed','false');});
    field.addEventListener('keydown',event=>{
      if (!(event.ctrlKey||event.metaKey) || event.altKey || event.shiftKey) return;
      const fn={b:bold,i:italic}[event.key.toLowerCase()]; if (fn) {event.preventDefault();fn();}
    });
  }
  window.SalaEditor={blocks,render,pdfDefinition,install};
})();

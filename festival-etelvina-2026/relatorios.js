'use strict';

function graficoHorario(horas) {
 if (!horas.length) return '<section class="pane inside"><h2>Vendas por hora</h2><p>Nenhuma venda registrada.</p></section>';
 const maximo = Math.max(...horas.map(h => h.vendas));
 const variosDias = horas[0].dia !== horas[horas.length - 1].dia;
 const periodo = h => (variosDias ? h.dia+' · ' : '')+h.hora;
 const picos = horas.filter(h => h.vendas === maximo).map(periodo);
 const linhas = horas.map(h => {
  const largura = maximo ? 100*h.vendas/maximo : 0;
  return '<tr><th scope="row">'+esc(periodo(h))+'</th><td><div class="medida-hora"><div class="trilho-hora" aria-hidden="true"><i style="width:'+largura+'%"></i></div><b>'+h.vendas+'</b></div></td><td>'+brl(h.bruto)+'</td></tr>';
 }).join('');
 return '<section class="pane inside por-hora"><h2>Vendas por hora</h2><p><b>Pico de '+maximo+' vendas por hora</b> · '+picos.map(esc).join(', ')+'</p><table><thead><tr><th>Hora · Manaus</th><th>Vendas</th><th>Valor bruto</th></tr></thead><tbody>'+linhas+'</tbody></table></section>';
}

function tabelaRelatorio(titulo,cabecalho,linhas) {
 return '<section class="bloco-relatorio"><h2>'+esc(titulo)+'</h2><table><thead><tr>'+cabecalho.map(c=>'<th scope="col">'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+linhas.map(l=>'<tr>'+l.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></section>';
}

function quadroAvarias(d) {
 if (!d.avarias?.length) return '';
 const linhas=d.avarias.map(a=>[a.nome,a.qtd,brl(a.preco),brl(a.qtd*a.preco)]);
 return '<section class="pane inside">'+tabelaRelatorio('Avarias · fichas cortadas incorretamente',['Produto','Qtd.','Unitário','Desconto'],linhas)+'<p class="small">Desconto de '+brl(d.total_avarias)+' no fechamento, sem atribuição a uma forma de pagamento.</p></section>';
}

function imprimirRelatorio(tipo) {
 if (role!=='admin' || page!=='admin') return;
 const estoque=tipo==='produtos';
 const d=dashboard;
 if (!estoque && !d) return;
 const area=document.createElement('article');
 area.id='relatorio-impresso';
 const titulo=estoque?'Relatório de produtos e estoque':'Relatório de vendas';
 let corpo;
 if (estoque) {
  corpo=tabelaRelatorio('Produtos cadastrados',['Produto','Compra','Venda','Estoque','Situação'],products.map(p=>[p.nome,p.custo==null?'A definir':brl(p.custo),p.preco==null?'A definir':brl(p.preco),p.estoque??'Não informado',!p.ativo?'Pausado':p.estoque===0?'Esgotado':p.preco==null?'Preço a definir':'À venda']));
 } else {
  const resumo=[['Vendas registradas',d.vendas],['Vendas brutas',brl(d.total)],['Devoluções',brl(d.estornos||0)],['Avarias',brl(d.total_avarias||0)],['Faturamento líquido',brl(d.total_liquido)],['Custo dos itens vendidos',d.custo==null?'A apurar':brl(d.custo)],['Lucro bruto',d.lucro==null?'A apurar':brl(d.lucro)]];
  const pagamentos=['Pix','Cartão','Dinheiro'].map(m=>[m,brl(d.metodos[m]||0),brl(d.saidas_metodo?.[m]||0),brl((d.metodos[m]||0)-(d.saidas_metodo?.[m]||0))]);
  corpo=tabelaRelatorio('Resumo do caixa',['Indicador','Valor'],resumo)+tabelaRelatorio('Recebimentos por forma de pagamento',['Forma','Bruto','Devolvido','Saldo'],pagamentos)+quadroAvarias(d)+graficoHorario(d.horas||[])+tabelaRelatorio('Produtos vendidos · após devoluções e avarias',['Produto','Unidades','Valor líquido'],d.ranking.map(r=>[r.nome,r.qtd,brl(r.total)]));
 }
 area.innerHTML='<div class="cabecalho-relatorio"><strong>Escola Municipal Etelvina Pereira Braga</strong><div>Festival de Fim de Ano 2026</div><h1>'+titulo+'</h1><small>Emitido em '+esc(localDate(new Date()))+' · Manaus</small></div>'+corpo;
 document.getElementById(area.id)?.remove();
 document.body.append(area);
 const limpar=()=>area.remove();
 window.addEventListener('afterprint',limpar,{once:true});
 try { window.print(); } catch(err) { limpar(); message('Abra a administração no navegador para imprimir o relatório.','error'); }
}

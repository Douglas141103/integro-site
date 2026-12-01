import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';

const read=name=>readFile(new URL('../portal/'+name,import.meta.url),'utf8');
const [ops,director]=await Promise.all(['financeiro-operacoes.js','financeiro-diretor.js'].map(read));

test('mesma aba retoma chave após recarregar e preserva a referência do comprovante',async t=>{
  const dom=new JSDOM('<input id="finance-reference-entrada">',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window;
  t.after(()=>w.close());
  w.eval(ops);
  const row={school_id:'escola',created_by:'diretor',amount_paid:330};
  const e2e='E'+'0'.repeat(20)+'A'.repeat(11);
  const args=[];
  w.document.querySelector('input').value=e2e;
  const db={rpc:async(name,request)=>{
    args.push(request);
    if(args.length===1)throw Error('Sem resposta');
    return {data:{status:'registrada',itens:[{id:'unico'}]}};
  }};
  await assert.rejects(w.financeOperacoes.register(db,'entrada',[row],'entrada'),/Sem resposta/);
  w.eval(ops);
  const after=await w.financeOperacoes.register(db,'entrada',[row],'entrada');
  assert.equal(args[0].p_chave,args[1].p_chave);
  assert.equal(args[1].p_itens[0].referencia_externa,'pix-e2e:'+e2e);
  assert.equal(after.rows[0].id,'unico');
  after.complete();
  assert.notEqual(w.financeOperacoes.pending('escola','diretor','entrada'),args[0].p_chave);
});

test('Direção abre o histórico, vincula e arquiva sem pedir contralançamento',async t=>{
  const dom=new JSDOM('<div id="entriesList"></div><div id="expensesList"></div><button data-finance-archive="entrada" hidden></button>',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window;
  t.after(()=>w.close());
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  const calls=[];
  w.state={profile:{role:'diretor'},user:{id:'diretor'},school:{id:'escola'},entries:[{id:'origem',amount_paid:330,receipt_number:167}],expenses:[]};
  w.$=id=>w.document.getElementById(id);
  w.escapeHtml=String;w.money=String;w.entryTypeLabel=String;w.showStatus=()=>{};w.reloadAll=async()=>{};w.renderAll=()=>{};
  w.client={rpc:async(name,args)=>{
    calls.push({name,args});
    if(name==='finance_historico_operacao')return {data:{eventos:[],similares:[],pode_estornar:true}};
    return {data:{acao:'arquivar',compensacao_id:null}};
  }};
  w.eval(ops);w.eval(director);w.renderEntries();
  assert.equal(w.document.querySelector('[data-finance-archive]').hidden,false);
  w.document.querySelector('[data-finance-history]').click();
  await new Promise(resolve=>setTimeout(resolve,0));
  const form=w.document.querySelector('dialog form');
  form.elements.motivo.value='Conferência sintética';form.elements.evidencia.value='Extrato de teste';form.elements.vinculo.value='valido';
  form.dispatchEvent(new w.Event('submit',{cancelable:true}));
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(calls[1].name,'finance_retificar_operacao');
  assert.deepEqual([calls[1].args.p_acao,calls[1].args.p_registro,calls[1].args.p_vinculado],['arquivar','origem','valido']);
  w.state.profile.role='coordenacao';w.renderEntries();assert.equal(w.document.querySelector('[data-finance-archive]').hidden,true);
});

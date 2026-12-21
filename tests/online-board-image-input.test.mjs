import assert from 'node:assert/strict';
import test from 'node:test';
import {JSDOM} from 'jsdom';
import {mountCardEditor} from '../aulas-online/board-card-editor.mjs';
import {pastedImage} from '../aulas-online/board-image-input.mjs';

const jpeg='data:image/jpeg;base64,/9j/AAAA';
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('clipboard accepts files and file items without treating plain text as a screenshot',()=>{
  const image={type:'image/png'};
  assert.equal(pastedImage({items:[{kind:'string',type:'text/plain'}]}),null);
  assert.equal(pastedImage({files:[{type:'text/plain'},image]}),image);
  assert.equal(pastedImage({items:[{kind:'file',type:image.type,getAsFile:()=>image}]}),image);
});

function setup(t){
  const {window:w}=new JSDOM('<section id="board-panel"><div class="board-toolbar"><select id="board-tool"><option value="pen">Caneta</option></select></div><input id="other"></section>');
  const root=w.document.querySelector('section'),tool=root.querySelector('select'),requests=[],sent=[];
  w.HTMLCanvasElement.prototype.getContext=()=>({fillRect(){},drawImage(){}});
  w.HTMLCanvasElement.prototype.toDataURL=()=>jpeg;
  w.URL.createObjectURL=()=>'blob:test';
  w.URL.revokeObjectURL=()=>{};
  w.Image=class{naturalWidth=300;naturalHeight=120;async decode(){}};
  const controls=mountCardEditor(root,{tool,ready:()=>true,drawMode(){},publish:item=>sent.push(item),
    generate:async req=>{requests.push(req);return {kind:req.kind,title:'Soma',lead:'2 + 2',steps:['Some os números.'],answer:'4'};}});
  t.after(()=>{controls.dispose();w.close();});
  const get=name=>root.querySelector('[data-'+name+']');
  const mode=kind=>{tool.value='ai-'+kind;tool.dispatchEvent(new w.Event('change'));};
  function paste(files=[new w.File(['example'],'print.png',{type:'image/png'})],target=get('prompt')){
    const e=new w.Event('paste',{bubbles:true,cancelable:true});
    Object.defineProperty(e,'clipboardData',{value:{files}});
    target.dispatchEvent(e);
    return e.defaultPrevented;
  }
  return {w,root,requests,sent,get,mode,paste};
}

test('image alone can be solved in either tool and is never automatically shared',async t=>{
  const {root,requests,sent,get,mode,paste}=setup(t);
  for(const kind of ['equation','question']){
    mode(kind);
    assert.equal(paste([]),false);
    assert.equal(paste(undefined,root.querySelector('#other')),false);
    assert.equal(paste(),true);
    assert.equal(get('generate').disabled,true);
    await tick();
    assert.equal(get('thumb').src,jpeg);
    assert.equal(requests.length,0);
    get('generate').click();await tick();
    assert.equal(requests.length,1);
    const req=requests.pop();
    assert.equal(req.kind,kind);
    assert.equal(req.image,jpeg);
    assert.equal(sent.length,0);
    get('remove').click();
    assert.equal(get('thumb').hasAttribute('src'),false);
    assert.equal(get('generate').disabled,true);
  }
});

test('a pending image cannot follow the teacher to a different tool',async t=>{
  const {w,mode,get,paste,requests}=setup(t);
  let resolve;
  w.Image.prototype.decode=()=>new Promise(done=>{resolve=done;});
  mode('equation');paste();await tick();
  mode('summary');resolve();await tick();
  assert.equal(paste(),false);
  assert.equal(get('photo').hidden,true);
  get('prompt').value='Ciclo da água';
  get('prompt').dispatchEvent(new w.Event('input'));
  get('generate').click();await tick();
  assert.equal(requests[0].image,null);
  mode('equation');
  assert.equal(get('thumb').hidden,true);
  assert.equal(get('generate').disabled,true);
});

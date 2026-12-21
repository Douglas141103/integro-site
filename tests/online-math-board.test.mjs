import assert from 'node:assert/strict';
import test from 'node:test';
import {JSDOM} from 'jsdom';
import {validMathAction,normalizeMathAction,drawMathAction,mountMathBoard} from '../aulas-online/math-board.mjs';
import {ClassroomCollaboration} from '../aulas-online/collaboration.mjs';

const line = {type:'math',kind:'number-line',position:[.5,.5],color:'#183f36',min:-2,max:2,divisions:4,marker:-1};
const bar = {type:'math',kind:'fraction-bar',position:[.5,.5],color:'#245edb',parts:4,filled:3};
test('shared math objects obey pupil permission, sync to late arrivals and undo in one action', () => {
  const teacher={id:'teacher',name:'Docente',isTeacher:true};
  const pupil={id:'pupil',name:'Estudante',isTeacher:false};
  const models=new Map(), people=[teacher,pupil], errors=[];
  function create(self) {
    const model=new ClassroomCollaboration({self,coordinatorId:teacher.id,peers:()=>people.filter(p=>p!==self),
      send:(id,message)=>{models.get(id)?.receive(self,structuredClone(message));return true;},
      error:message=>errors.push(message)});
    models.set(self.id,model);return model;
  }
  const main=create(teacher), student=create(pupil);
  main.open(pupil);
  student.submit(bar); assert.equal(main.state.board.length,0);assert.match(errors.at(-1),/liberar/);
  main.submit(line);main.submit({type:'permission',allowed:true});student.submit(bar);
  assert.deepEqual(main.state.board.map(e=>e.action),[line,bar]);
  assert.deepEqual(student.state.board,main.state.board);
  const late={id:'late',name:'Estudante 2',isTeacher:false};people.push(late);
  const replica=create(late);main.open(late);assert.deepEqual(replica.state.board,main.state.board);
  student.submit({type:'undo'});assert.deepEqual(replica.state.board.map(e=>e.action),[line]);
  assert.deepEqual(student.state.board,main.state.board);
});
test('line ranges, fractions and marker bounds are validated before relay', () => {
  assert.ok(validMathAction({...line,min:-1.234,max:0,marker:null,divisions:40}));
  for (const patch of [{min:2},{max:-3},{min:-10001},{marker:2.1},{marker:NaN},{marker:undefined},{divisions:0},{divisions:41},{divisions:2.5},{min:.0001},{position:[-.01,0]},{position:[,0]},{position:[Infinity,1]},{color:'invalid'}]) {
    assert.equal(validMathAction({...line,...patch}), false, JSON.stringify(patch));
  }
  for (const patch of [{parts:1,filled:0},{parts:24,filled:24}]) assert.ok(validMathAction({...bar,...patch}));
  for (const patch of [{parts:0},{parts:25},{filled:5},{filled:-1},{filled:1.1},{filled:'1'}]) assert.equal(validMathAction({...bar,...patch}),false);
  assert.deepEqual(normalizeMathAction({...bar,position:[.1234567,.5],extra:'discard'}),{...bar,position:[.1235,.5]});
});

function recording() {
  const ops = [];
  const ctx = {};
  for (const name of ['save','restore','scale','translate','rotate','beginPath','moveTo','lineTo','stroke','fill','fillText','fillRect','strokeRect','arc']) {
    ctx[name] = (...args) => ops.push([name, ...args]);
  }
  return {ctx, ops, find:name=>ops.filter(op=>op[0]===name)};
}
test('number-line ticks have equal spacing and the marker is interpolated in the interval', () => {
  const {ctx,ops,find} = recording();
  drawMathAction(ctx,line,1200,720);
  const ticks = find('moveTo').slice(1);
  assert.equal(ticks.length, 5);
  const coordinates = ticks.map(op=>op[1]);
  for(let i=1;i<coordinates.length;i++) assert.equal(coordinates[i]-coordinates[i-1],coordinates[1]-coordinates[0]);
  assert.equal(find('arc')[0][1],coordinates[1]);
  assert.deepEqual(find('fillText').map(op=>op[1]), ['-2','-1','0','1','2','-1']);
  assert.deepEqual(ops.at(-1),['restore']);
  const thirds = recording();
  drawMathAction(thirds.ctx,{...line,min:0,max:1,divisions:3,marker:null},1200,720);
  assert.deepEqual(thirds.find('fillText').map(op=>op[1]),['0','1/3','2/3','1']);
  assert.equal(thirds.find('arc').length,0);
});

test('fraction shading covers exactly the selected proportion, including zero and one whole', () => {
  for(const filled of [0,1,3,4]){
    const {ctx,find} = recording();
    drawMathAction(ctx,{...bar,filled},1200,720);
    const rectangles = find('fillRect');
    assert.equal(rectangles.length,filled ? 2 : 1);
    assert.equal((rectangles[1]?.[3]??0)/rectangles[0][3],filled/4);
    assert.equal(find('moveTo').length,3);
    assert.equal(find('fillText')[0][1],filled+'/4');
  }
});
test('placement at all four edges keeps the entire diagram on the board; dimensions scale together', () => {
  for(const action of [line,bar])for(const x of [0,1])for(const y of [0,1]){
    const {ctx,find} = recording();
    drawMathAction(ctx,{...action,position:[x,y]},600,360);
    assert.deepEqual(find('scale')[0],['scale',.5,.5]);
    const [,left,top] = find('translate')[0];
    const size = action.kind === 'number-line' ? [640,94] : [440,90];
    assert.ok(left>=0 && left+size[0]<=1200 && top>=0 && top+size[1]<=720);
    assert.equal(x===0?left:left+size[0],1200*x);
    assert.equal(y===0?top:top+size[1],720*y);
  }
});
test('permission, live preview, positional and keyboard insertion, recovery and disposal use one action per placement', () => {
  const dom = new JSDOM('<section><div class="board-toolbar"><select id="board-tool"><option value="pen">Caneta</option></select><select id="board-color"><option>#183f36</option><option>#245edb</option></select></div></section>');
  const doc = dom.window.document, root = doc.querySelector('section'), tool = doc.querySelector('#board-tool'), sent=[];
  const controls = mountMathBoard(root,{submit:a=>{sent.push(a);return true;}});
  const fire = (target,event)=>target.dispatchEvent(new dom.window.Event(event,{bubbles:true}));
  const choose = kind=>{tool.value=kind;fire(tool,'change');};
  const field=name=>root.querySelector('[name="'+name+'"]');
  const set = (name,value)=>{field(name).value=value;fire(field(name),'input');};
  const button = root.querySelector('.math-center'),preview=root.querySelector('svg');
  try {
    assert.equal(controls.placeAt([.1,.7]),false);
    choose('fraction-bar');
    assert.equal(button.disabled,true);
    assert.equal(controls.placeAt([.1,.7]),true);
    assert.equal(sent.length,0);
    controls.setWritable(true);
    set('parts','8'); set('filled','5');
    assert.match(preview.getAttribute('aria-label'),/5 de 8/);
    button.click();
    assert.deepEqual(sent[0],{...bar,color:'#183f36',parts:8,filled:5});
    controls.placeAt([.25,.75]); assert.deepEqual(sent[1].position,[.25,.75]);
    set('filled','9');
    assert.equal(button.disabled,true);
    assert.ok(preview.hasAttribute('hidden'));
    controls.placeAt([.5,.5]); assert.equal(sent.length,2);
    choose('number-line');set('min','-3');set('max','3');set('marker','');set('divisions','6');
    const color=root.querySelector('#board-color');color.value='#245edb';fire(color,'change');
    assert.match(preview.getAttribute('aria-label'),/6 divisões/);
    controls.placeAt([0,1]);
    assert.deepEqual(sent[2],{...line,min:-3,max:3,marker:null,divisions:6,color:'#245edb',position:[0,1]});
    controls.setWritable(false);button.click();controls.placeAt([.1,.2]);
    assert.equal(sent.length,3);
    controls.dispose();
    assert.equal(tool.value,'pen');assert.equal(tool.options.length,1);assert.equal(root.querySelector('.math-board'),null);
    button.click();assert.equal(sent.length,3);
  } finally { dom.window.close(); }
});

test('−4 a 7 has eleven unit intervals, twelve labels and no implicit marker on the board or preview', () => {
  const dom = new JSDOM('<section><div class="board-toolbar"><select id="board-tool"><option value="pen">Caneta</option></select><select id="board-color"><option>#183f36</option></select></div></section>');
  const root=dom.window.document.querySelector('section'), sent=[];
  const controls=mountMathBoard(root,{submit:a=>sent.push(a)});
  const field=name=>root.querySelector('[name="'+name+'"]');
  const set=(name,value)=>{
    field(name).value=value;
    field(name).dispatchEvent(new dom.window.Event('input',{bubbles:true}));
  };
  const tool=root.querySelector('#board-tool'), insert=root.querySelector('.math-center');
  const labels=()=>[...root.querySelectorAll('svg text')].map(node=>node.textContent);
  try {
    controls.setWritable(true);
    tool.value='number-line';
    tool.dispatchEvent(new dom.window.Event('change'));
    set('min','−4');set('max','7');
    const expected=Array.from({length:12},(_,i)=>String(i-4));
    assert.equal(field('divisions').value,'11');
    assert.deepEqual(labels(),expected);
    assert.match(root.querySelector('.math-summary').textContent,/Passo de 1 .*11 intervalos .*12 marcas/);
    insert.click();
    assert.equal(sent.length,1);
    assert.deepEqual(sent[0],{...line,min:-4,max:7,divisions:11,marker:null});
    const board=recording();
    drawMathAction(board.ctx,sent[0],768,1024);
    const ticks=board.find('moveTo').slice(1).map(op=>op[1]);
    assert.equal(ticks.length,12);
    assert.deepEqual(board.find('fillText').map(op=>op[1]),expected);
    assert.deepEqual(board.find('fillText').map(op=>op[2]),ticks);
    for(let i=1;i<ticks.length;i++)assert.ok(Math.abs(ticks[i]-ticks[i-1]-(ticks[1]-ticks[0]))<1e-9);
    set('marker','-2,5');
    insert.click();
    const marked=recording();
    drawMathAction(marked.ctx,sent[1],768,1024);
    assert.ok(Math.abs(marked.find('arc')[0][1]-(ticks[1]+ticks[2])/2)<1e-9);
    set('marker',''); set('divisions','22');
    assert.equal(labels()[1],'-3,5');
    set('max','8');assert.equal(labels().length,23);
    root.querySelector('.math-auto').click();assert.equal(labels().length,13);
    set('min','-0,5');set('max','0,5');
    assert.equal(labels()[5],'0');assert.equal(labels()[6],'0,1');
    set('min','-0,5555');assert.equal(insert.disabled,true);
    set('min','0');set('max','0');assert.equal(insert.disabled,true);
    set('max','1');set('marker','2');assert.equal(insert.disabled,true);
    set('marker','');assert.equal(insert.disabled,false);
    controls.setWritable(false);insert.click();assert.equal(sent.length,2);
  } finally { controls.dispose();dom.window.close(); }
});

test('all 1–40 divisions retain every label, including recurring fractions and dense scales',()=>{
  for (const [min,max] of [[-20,20],[-9999.999,9999.999],[0,.001],[-4,7]]) {
    for(let divisions=1;divisions<=40;divisions++) {
      const r=recording();
      drawMathAction(r.ctx,{...line,min,max,divisions,marker:null},768,1024);
      const labels=r.find('fillText').map(op=>op[1]);
      assert.equal(labels.length,divisions+1);
      assert.equal(new Set(labels).size,divisions+1);
      assert.ok(!labels.includes('-0'));
      labels.forEach((text,i)=>{
        const [a,b=1]=text.replace(',','.').split('/').map(Number);
        assert.ok(Math.abs(a/b-(min+(max-min)*i/divisions))<1e-9);
      });
    }
  }
});

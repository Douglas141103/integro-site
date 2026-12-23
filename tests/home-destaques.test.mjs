import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
function page(t, reduced = false) {
  const dom = new JSDOM(read('index.html'), {
    url: 'https://www.institutointegro.com.br/', runScripts: 'outside-only', pretendToBeVisual: true
  });
  const w = dom.window;
  t.after(() => w.close());
  const d = w.document;
  let timer;
  w.matchMedia = () => ({ matches: reduced, addEventListener() {} });
  w.setTimeout = fn => { timer = fn; return 1; };
  w.clearTimeout = () => { timer = null; };
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  w.HTMLDialogElement.prototype.close = function () { this.open = false; };
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.eval(read('assets/home-menu-2027.js'));
  w.eval(read('assets/destaques.js'));
  const active = () => d.querySelector('.feature:not([inert]) .site-action').hash;
  return { d, active, tick: () => timer?.(), running: () => Boolean(timer) };
}

test('quatro cartazes em ordem, com artes locais, links próprios e retorno ao primeiro', t => {
  const { d, active, tick } = page(t);
  const expected = ['#pre-matricula','#aulas-online','#atendimento-especializado','#preparatorios'];
  assert.equal(d.querySelectorAll('.feature').length, expected.length);
  for (const [index, hash] of expected.entries()) {
    assert.equal(active(), hash);
    assert.equal(d.querySelectorAll('.feature[aria-hidden="true"][inert]').length, 3);
    assert.equal(d.querySelector('[data-slide][aria-current]').dataset.slide, String(index));
    const img = d.querySelector('.feature:not([inert]) img');
    assert.ok(existsSync(new URL(img.getAttribute('src').slice(1), root)));
    tick();
  }
  assert.equal(active(), expected[0]);
  d.querySelector('[data-move="-1"]').click();
  assert.equal(active(), expected[3]);
  d.querySelector('[data-move="1"]').click();
  assert.equal(active(), expected[0]);
  d.querySelector('#rotation').click();
  tick();
  assert.equal(active(), expected[0]);
  d.querySelector('#rotation').click();
  tick();
  assert.equal(active(), expected[1]);
});

test('com movimento reduzido, a troca é manual e cada ação abre o painel anunciado', t => {
  const { d, active, running } = page(t, true);
  assert.equal(running(), false);
  for (const dot of d.querySelectorAll('[data-slide]')) {
    dot.click();
    const id = active();
    d.querySelector('.feature:not([inert]) .site-action').click();
    assert.equal(d.querySelector('#explore-dialog').open, true);
    assert.equal(d.querySelector(id).hidden, false);
    assert.equal(d.querySelector('.explore-dialog-nav [aria-current]').hash, id);
    d.querySelector('#explore-close').click();
    assert.equal(running(), false);
  }
});

test('cartaz ampliado, formulário e foco no link suspendem a troca', async t => {
  const { d, running } = page(t);
  d.querySelector('#show-poster').click();
  assert.equal(d.querySelector('#poster').open, true);
  assert.equal(running(), false);
  d.querySelector('#poster img').click();
  await Promise.resolve();
  assert.equal(d.querySelector('#poster').open, false);
  assert.equal(d.querySelector('#pre-matricula').hidden, false);
  assert.equal(running(), false);
  d.querySelector('#explore-close').click();
  assert.equal(d.activeElement.id, 'show-poster');
  assert.equal(running(), false);
  d.activeElement.blur();
  await Promise.resolve();
  assert.equal(running(), true);
});

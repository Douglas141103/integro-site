'use strict';
const field = document.querySelector('#prompt');
const statusLine = document.querySelector('#status');
const copyButton = document.querySelector('#copy');
const printButton = document.querySelector('.print');
copyButton.hidden = printButton.hidden = false;
field.addEventListener('input', () => { statusLine.textContent = ''; });
copyButton.addEventListener('click', async () => {
  if (!field.value.trim()) {
    statusLine.textContent = 'Escreva seu pedido antes de copiar.';
    field.focus();
    return;
  }
  try {
    await navigator.clipboard.writeText(field.value);
    statusLine.textContent = 'Pedido copiado. Cole no modo Pedagógico.';
  } catch {
    field.focus();
    field.select();
    statusLine.textContent = 'Texto selecionado. Use a opção Copiar do dispositivo.';
  }
});
printButton.addEventListener('click', () => window.print());

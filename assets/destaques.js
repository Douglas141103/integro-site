(() => {
  'use strict';
  const root = document.getElementById('campanha-2027');
  const track = root.querySelector('.showcase-track');
  const slides = [...track.children];
  const controls = root.querySelector('.showcase-controls');
  const dots = [...controls.querySelectorAll('[data-slide]')];
  const rotation = document.getElementById('rotation');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const poster = document.getElementById('poster');
  const panel = document.getElementById('explore-dialog');
  const delay = 6500;
  let current = 0;
  let paused = reduced.matches;
  let timer;
  let hovering = false;
  let onscreen = true;

  function schedule() {
    clearTimeout(timer);
    if (paused || !onscreen || document.hidden || poster.open || panel.open ||
        hovering || track.contains(document.activeElement)) return;
    timer = setTimeout(() => show(current + 1), delay);
  }
  function show(index) {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, n) => {
      const active = n === current;
      slide.toggleAttribute('inert', !active);
      slide.setAttribute('aria-hidden', String(!active));
      if (active) dots[n].setAttribute('aria-current', 'true');
      else dots[n].removeAttribute('aria-current');
    });
    schedule();
  }
  function pause(value) {
    paused = value;
    rotation.setAttribute('aria-label', paused ? 'Iniciar carrossel' : 'Pausar carrossel');
    rotation.classList.toggle('paused', paused);
    track.setAttribute('aria-live', paused ? 'polite' : 'off');
    schedule();
  }

  // All four panels share one grid cell to reserve space for the longest copy.
  slides.forEach(slide => { slide.hidden = false; });
  controls.hidden = false;
  show(0);
  pause(paused);
  controls.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button === rotation) return pause(!paused);
    if (button.hasAttribute('data-slide')) show(Number(button.dataset.slide));
    else show(current + Number(button.dataset.move));
  });
  controls.addEventListener('keydown', event => {
    if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    show(current + (event.key === 'ArrowRight' ? 1 : -1));
    dots[current].focus({ preventScroll: true });
  });
  track.addEventListener('pointerenter', event => {
    hovering = event.pointerType === 'mouse';
    schedule();
  });
  track.addEventListener('pointerleave', () => { hovering = false; schedule(); });
  track.addEventListener('focusin', schedule);
  track.addEventListener('focusout', () => queueMicrotask(schedule));
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', () => pause(reduced.matches));
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      onscreen = entry.isIntersecting;
      schedule();
    }).observe(root);
  }
  new MutationObserver(schedule).observe(panel, { attributes: true, attributeFilter: ['open'] });

  let touch;
  track.addEventListener('touchstart', event => {
    touch = event.touches.length === 1 ? event.touches[0] : null;
    clearTimeout(timer);
  }, { passive: true });
  track.addEventListener('touchend', event => {
    if (touch) {
      const dx = event.changedTouches[0].clientX - touch.clientX;
      const dy = event.changedTouches[0].clientY - touch.clientY;
      if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) show(current + (dx < 0 ? 1 : -1));
    }
    touch = null;
    schedule();
  }, { passive: true });
  track.addEventListener('touchcancel', () => { touch = null; schedule(); });

  if (typeof poster.showModal === 'function') {
    document.getElementById('show-poster').addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      poster.showModal();
      schedule();
    });
    poster.addEventListener('click', event => {
      if (event.target === poster || event.target.closest('a')) poster.close();
    });
    poster.addEventListener('close', schedule);
  }
})();

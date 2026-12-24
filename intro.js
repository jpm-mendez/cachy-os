// Theme picker, the ribbon text that names the theme, and the cursor lens.
(() => {
  const root = document.documentElement;
  const header = document.querySelector('header');
  const intro = document.getElementById('intro');
  const lens = document.querySelector('.lens');
  const swatches = [...document.querySelectorAll('.swatch')];
  const names = [...Array(2)].map(() => '<span><b></b> / CACHYOS /</span>'.repeat(4)).join('');
  document.querySelector('.ribbon div').innerHTML = names;

  const apply = button => {
    swatches.forEach(b => {
      b.classList.toggle('active', b === button);
      b.setAttribute('aria-pressed', b === button);
    });
    root.style.setProperty('--accent', button.dataset.color);
    root.style.setProperty('--accent-soft', button.dataset.soft);
    document.querySelector('.travel-title span').textContent = button.title;
    document.querySelectorAll('.ribbon b').forEach(b => { b.textContent = button.title.toUpperCase(); });
    document.title = `CachyOS ${button.title}`;
    dispatchEvent(new Event('themechange'));
    try { localStorage.setItem('theme', button.title); } catch {}
  };
  let saved = null;
  try { saved = localStorage.getItem('theme'); } catch {}
  swatches.forEach(b => b.addEventListener('click', () => apply(b)));
  apply(swatches.find(b => b.title === saved) || swatches[0]);

  const demo = document.getElementById('demo');
  const top = () => header.classList.toggle('over', demo.getBoundingClientRect().top > 62);
  addEventListener('scroll', top, { passive: true });
  addEventListener('resize', top, { passive: true });
  top();

  const fine = matchMedia('(pointer: fine) and (hover: hover)');
  let at = null;
  const move = () => {
    const el = at && document.elementFromPoint(at.x, at.y);
    const on = !!el && fine.matches && !(intro.style.opacity && +intro.style.opacity < .5) && !!el.closest('#intro, header') && intro.getBoundingClientRect().bottom > at.y
      && !el.closest('a, button, .swatches');
    lens.classList.toggle('on', on);
    if (at) lens.style.translate = `${at.x}px ${at.y}px`;
  };
  addEventListener('pointermove', e => { at = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null; move(); }, { passive: true });
  addEventListener('scroll', () => requestAnimationFrame(move), { passive: true });
  document.addEventListener('pointerleave', () => { at = null; move(); });
})();

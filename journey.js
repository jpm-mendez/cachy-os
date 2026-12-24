// Scroll-linked handover: the portrait dissolves into the lake, the title
// appears while travelling, then the recordings arrive. No hard edge.
(() => {
  const journey = document.querySelector('.journey');
  const intro = document.getElementById('intro');
  const title = document.querySelector('.travel-title');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const update = () => {
    if (still.matches) { intro.removeAttribute('style'); return; }
    const p = Math.max(0, Math.min(1, scrollY / (journey.offsetHeight - innerHeight)));
    const out = smooth(.03, .48, p);
    intro.style.opacity = 1 - out;
    intro.style.visibility = out >= 1 ? 'hidden' : 'visible';
    intro.style.setProperty('--zoom', 1 + out * .28);
    intro.style.setProperty('--rise', `${out * -90}px`);
    title.style.opacity = smooth(.32, .55, p) * (1 - smooth(.72, .96, p));
    title.style.translate = `0 ${(1 - smooth(.32, .6, p)) * 40}px`;
  };
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update, { passive: true });
  still.addEventListener('change', update);
  update();
})();

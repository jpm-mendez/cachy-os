// Background parallax and pointer tilt. Mouse only, off for reduced motion.
(() => {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const scroll = () => {
    if (still.matches) return;
    root.style.setProperty('--sy', scrollY);
    root.style.setProperty('--grid', `${(scrollY * .25) % 64}px`);
  };
  addEventListener('scroll', scroll, { passive: true });
  scroll();
  if (!matchMedia('(pointer: fine) and (hover: hover)').matches) return;

  addEventListener('pointermove', e => {
    if (still.matches) return;
    root.style.setProperty('--px', (e.clientX / innerWidth - .5).toFixed(3));
    root.style.setProperty('--py', (e.clientY / innerHeight - .5).toFixed(3));
  }, { passive: true });

  document.querySelectorAll('.arch-card, .key-card').forEach(card => {
    card.classList.add('tilt');
    const max = card.classList.contains('key-card') ? 6 : 8;
    card.addEventListener('pointermove', e => {
      if (still.matches) return;
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.style.setProperty('--ry', `${((x - .5) * max).toFixed(2)}deg`);
      card.style.setProperty('--rx', `${((.5 - y) * max).toFixed(2)}deg`);
      card.style.setProperty('--gx', `${x * 100}%`);
      card.style.setProperty('--gy', `${y * 100}%`);
      card.style.transitionDelay = '0ms';
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  });
})();

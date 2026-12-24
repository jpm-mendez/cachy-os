// Plays one slice of media/demo.mp4 per feature, then moves to the next screen.
(() => {
  // [title, screenshot, start, end] in seconds of the walkthrough recording
  const clips = [
    ['Clean Desktop', 'desktop', 0, 2.5],
    ['Dashboard', 'dashboard', 3, 5.4],
    ['Media', 'media', 6, 8.5],
    ['Performance', 'performance', 9, 10.6],
    ['Weather', 'weather', 11, 13.5],
    ['Sidebar', 'sidebar', 14, 18],
    ['Launcher', 'launcher', 22, 25.4],
    ['Desktop Controls', 'controls', 26, 27.6],
    ['Nexus Settings', 'settings', 28.8, 30.6],
    ['Session', 'session', 32, 36.5],
  ];
  const root = document.getElementById('demo');
  const stage = root.querySelector('.reel-stage');
  const dots = root.querySelector('.reel-dots');
  const title = root.querySelector('.reel-title');
  const toggle = root.querySelector('[data-act="toggle"]');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const n = clips.length;

  const video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.preload = 'metadata';
  video.src = 'media/demo.mp4';
  video.setAttribute('aria-hidden', 'true');

  let index = 0, paused = still.matches, visible = false, frame = 0, drag = null, swiped = false;

  const screens = clips.map(([name, shot], i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'screen';
    b.innerHTML = `<img src="media/${shot}.png" alt="${name} screenshot" loading="lazy" draggable="false">`;
    b.addEventListener('click', () => { if (!swiped && i !== index) go(i); });
    stage.append(b);
    return b;
  });
  const marks = clips.map(([name], i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-label', name);
    b.addEventListener('click', () => go(i));
    dots.append(b);
    return b;
  });

  const playing = () => !paused && visible && !document.hidden;
  const sync = () => {
    toggle.textContent = paused ? 'Play' : 'Pause';
    if (playing()) video.play().catch(() => {}); else video.pause();
    cancelAnimationFrame(frame);
    if (playing()) frame = requestAnimationFrame(watch);
  };
  const watch = () => {
    const [, , start, end] = clips[index];
    const at = video.currentTime;
    marks[index].style.setProperty('--p', `${Math.max(0, Math.min(100, (at - start) / (end - start) * 100))}%`);
    if (!video.seeking && (at >= end || video.ended)) { go(index + 1); return; }
    frame = requestAnimationFrame(watch);
  };
  function go(to) {
    marks[index].style.removeProperty('--p');
    index = (to + n) % n;
    screens.forEach((el, i) => {
      // shortest way round the loop: -n/2 .. n/2
      const o = ((i - index + n + Math.floor(n / 2)) % n) - Math.floor(n / 2);
      el.style.setProperty('--o', Math.max(-2, Math.min(2, o)));
      el.style.setProperty('--far', Math.min(2, Math.abs(o)));
      el.style.zIndex = 10 - Math.abs(o);
      el.classList.toggle('gone', Math.abs(o) > 1);
      el.toggleAttribute('inert', Math.abs(o) > 1);
      el.setAttribute('aria-current', o === 0);
    });
    marks.forEach((m, i) => i === index ? m.setAttribute('aria-current', 'step') : m.removeAttribute('aria-current'));
    title.textContent = clips[index][0];
    video.classList.remove('ready');
    screens[index].append(video);
    video.currentTime = clips[index][2];
    sync();
  }

  video.addEventListener('seeked', () => video.classList.add('ready'));
  video.addEventListener('loadedmetadata', () => { video.currentTime = clips[index][2]; });
  root.querySelector('[data-act="prev"]').addEventListener('click', () => go(index - 1));
  root.querySelector('[data-act="next"]').addEventListener('click', () => go(index + 1));
  toggle.addEventListener('click', () => { paused = !paused; sync(); });
  root.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
  });
  stage.addEventListener('pointerdown', e => { drag = e.clientX; swiped = false; });
  stage.addEventListener('pointerup', e => {
    if (drag !== null && Math.abs(e.clientX - drag) > 45) { swiped = true; go(index + (e.clientX < drag ? 1 : -1)); }
    drag = null;
  });
  stage.addEventListener('pointercancel', () => { drag = null; });
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, { threshold: .35 }).observe(stage);
  go(0);
})();

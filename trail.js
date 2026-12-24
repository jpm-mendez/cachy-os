// Cursor smoke trail, ported from jpm-mendez/portfolio:
// src/experience/cursor/{CursorTrail,WorldsTrailField}.ts, core/{pointerPath,projectPigment}.ts
// Same shaders and timings; three.js replaced with plain WebGL2.
(() => {
  const canvas = document.getElementById('cursorTrail');
  const fine = matchMedia('(pointer: fine) and (hover: hover)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return;

  const SEGMENTS = 32, CAPACITY = 512, SPACING = 5, MAX_JUMP = 240;
  const IDLE_RATE = 1.15, DECAY = 0.40;

  /* ---------- pigment (Oklab mixing, identical to projectPigment.ts) ---------- */
  const toLab = ([r, g, b]) => {
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
    const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
    const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + .4505937099 * s,
      .0259040371 * l + .7827717662 * m - .808675766 * s];
  };
  const toLinear = (L, a, b) => {
    const l = (L + .3963377774 * a + .2158037573 * b) ** 3;
    const m = (L - .1055613458 * a - .0638541728 * b) ** 3;
    const s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
      -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
  };
  const inGamut = c => c.every(v => v >= 0 && v <= 1);
  const gamut = (lightness, chroma, hue) => {
    const at = c => toLinear(lightness, c * Math.cos(hue), c * Math.sin(hue));
    let rgb = at(chroma);
    if (!inGamut(rgb)) {
      let low = 0, high = chroma;
      for (let i = 0; i < 18; i++) {
        const c = (low + high) / 2;
        if (inGamut(at(c))) low = c; else high = c;
      }
      chroma = low; rgb = at(chroma);
    }
    return { lightness, chroma, hue, rgb };
  };
  const derive = hex => {
    const linear = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
    const [l, a, b] = toLab(linear);
    const chroma = Math.hypot(a, b); // a grey theme stays grey
    return gamut(Math.max(.72, Math.min(.88, l)), chroma < .03 ? chroma : Math.max(.14, chroma), Math.atan2(b, a));
  };
  const mix = (from, to, t) => {
    const d = Math.atan2(Math.sin(to.hue - from.hue), Math.cos(to.hue - from.hue));
    return gamut(from.lightness + (to.lightness - from.lightness) * t,
      from.chroma + (to.chroma - from.chroma) * t, from.hue + d * t);
  };

  // Portfolio project accents (projectOrder.json), one per page section.
  // The showcase (#demo) follows the chosen theme instead.
  const stops = [
    ['#demo', '#39C5BB'],
    ['#stack', '#FF8B3D'], ['#shortcuts', '#AD62FF'], ['#install', '#5CE1E6'], ['footer', '#FFDC32'],
  ].map(([sel, hex]) => ({ el: document.querySelector(sel), pigment: derive(hex) })).filter(s => s.el);

  const showcase = stops.find(s => s.el.id === 'demo');
  const followTheme = () => {
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    if (showcase && /^#[0-9a-f]{6}$/i.test(accent)) showcase.pigment = derive(accent);
  };
  addEventListener('themechange', followTheme);
  followTheme();

  /* ---------- shaders ---------- */
  const vertex = `#version 300 es
  out vec2 vUv;
  void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

  const fieldSource = `#version 300 es
  precision highp float;
  in vec2 vUv;out vec4 outColor;
  uniform sampler2D uHistory;uniform vec2 uCss,uGrid;uniform float uTime,uDt,uSize,uStrength;uniform int uCount;
  uniform vec4 uSegments[32],uIdle;uniform vec3 uPigments[32],uIdleColor;uniform float uWeights[32];
  vec2 flow(vec2 p){
    float a=p.x*.014+uTime*.22,b=p.y*.018-uTime*.17,c=p.x*.048-uTime*.16,d=p.y*.043+uTime*.19;
    return vec2(sin(a)*cos(b)*43.2,-cos(a)*sin(b)*33.6)+vec2(cos(c)*cos(d)*16.3,sin(c)*sin(d)*18.2)+vec2(1.,-7.);
  }
  void main(){
    vec2 css=vec2(vUv.x*uCss.x,(1.-vUv.y)*uCss.y),drift=flow(css),advect=vec2(drift.x,-drift.y)*uDt/uCss;
    vec2 uv=vUv-advect,blur=vec2(.85*sqrt(max(.001,uDt)*60.))/uGrid;
    vec4 old=(texture(uHistory,uv)*.52+(texture(uHistory,uv+vec2(blur.x,0.))+texture(uHistory,uv-vec2(blur.x,0.))+texture(uHistory,uv+vec2(0.,blur.y))+texture(uHistory,uv-vec2(0.,blur.y)))*.12)*exp(-uDt/${DECAY.toFixed(2)});
    vec3 mass=old.rgb;float density=old.a;float radius=14.*uSize;
    for(int i=0;i<32;i++){
      if(i>=uCount)break;vec4 seg=uSegments[i];float envelope=28.*uSize;
      if(any(lessThan(css,min(seg.xy,seg.zw)-envelope))||any(greaterThan(css,max(seg.xy,seg.zw)+envelope)))continue;
      vec2 ab=seg.zw-seg.xy;float t=clamp(dot(css-seg.xy,ab)/max(.01,dot(ab,ab)),0.,1.),dist=length(css-seg.xy-ab*t);
      float body=exp(-dist*dist/(radius*radius)),wisp=exp(-dist*dist/(radius*radius*2.8))*.085;
      float deposit=(body+wisp)*uWeights[i]/(radius*1.77245)*1.3*uStrength;
      mass+=uPigments[i]*deposit;density+=deposit;
    }
    vec2 offset=css-uIdle.xy;
    float idle=exp(-dot(offset,offset)/max(.01,uIdle.w*uIdle.w))*uIdle.z;
    mass+=uIdleColor*idle;density+=idle;
    if(density>2.8){mass*=2.8/density;density=2.8;}
    float edge=smoothstep(0.,.008,min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y)));
    outColor=vec4(mass,density)*edge;
  }`;

  const displaySource = `#version 300 es
  precision highp float;
  in vec2 vUv;out vec4 outColor;
  uniform sampler2D uTrail;uniform vec2 uHeadPointer,uHeadPrevious,uHeadCss;
  uniform vec3 uHeadColor;uniform float uHeadEmit,uHeadSize;
  vec3 srgb(vec3 c){return mix(1.055*pow(c,vec3(1./2.4))-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));}
  void main(){
    vec4 field=texture(uTrail,vUv);float density=field.a;
    vec2 p=vec2(vUv.x*uHeadCss.x,(1.-vUv.y)*uHeadCss.y),a=uHeadPrevious,b=uHeadPointer,ab=b-a;
    float t=clamp(dot(p-a,ab)/max(.01,dot(ab,ab)),0.,1.),dist=length(p-a-ab*t);
    float radius=16.*uHeadSize,head=exp(-dist*dist/(radius*radius))*uHeadEmit;
    float added=max(0.,head*1.35-density);density+=added;vec3 mass=field.rgb+uHeadColor*added;
    vec3 pigment=density>.0001?mass/density:vec3(0.);
    float alpha=1.-exp(-density*2.1);
    outColor=vec4(srgb(pigment)*alpha,alpha);
  }`;

  const program = source => {
    const p = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, source]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const cache = {};
    return { p, u: name => cache[name] ??= gl.getUniformLocation(p, name) };
  };

  let field, display, targets = [], W = 0, H = 0;
  const target = () => {
    const texture = gl.createTexture(), buffer = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, buffer };
  };
  const resize = () => {
    const tw = Math.max(1, Math.min(Math.round(innerWidth * devicePixelRatio), 1200, innerWidth));
    const th = Math.max(1, Math.round(tw * innerHeight / innerWidth));
    canvas.width = Math.round(innerWidth * Math.min(devicePixelRatio, 2));
    canvas.height = Math.round(innerHeight * Math.min(devicePixelRatio, 2));
    if (tw === W && th === H && targets.length) return;
    targets.forEach(t => { gl.deleteTexture(t.texture); gl.deleteFramebuffer(t.buffer); });
    W = tw; H = th; targets = [target(), target()];
  };
  const build = () => {
    field = program(fieldSource); display = program(displaySource);
    targets = []; resize();
  };

  /* ---------- pointer path (pointerPath.ts) ---------- */
  let queue = [], previous = null;
  const segments = new Float32Array(SEGMENTS * 4), pigments = new Float32Array(SEGMENTS * 3), weights = new Float32Array(SEGMENTS);
  const consume = now => {
    let n = 0;
    while (queue.length && n < SEGMENTS) {
      const s = queue[0];
      if (now - s.time > 250) { previous = null; queue.shift(); continue; }
      const dx = previous ? s.x - previous.x : 0, dy = previous ? s.y - previous.y : 0, distance = Math.hypot(dx, dy);
      if (!previous || distance > MAX_JUMP) { previous = { x: s.x, y: s.y, rgb: [...s.rgb] }; queue.shift(); continue; }
      if (distance < .001) { queue.shift(); continue; }
      const part = Math.min(1, SPACING / distance);
      const nx = previous.x + dx * part, ny = previous.y + dy * part;
      segments.set([previous.x, previous.y, nx, ny], n * 4);
      for (let c = 0; c < 3; c++) {
        const a = previous.rgb[c], b = s.rgb[c];
        pigments[n * 3 + c] = a + (b - a) * part * .5;
        previous.rgb[c] = a + (b - a) * part;
      }
      weights[n] = Math.min(SPACING, distance);
      previous.x = nx; previous.y = ny;
      if (part === 1) queue.shift();
      n++;
    }
    return n;
  };

  /* ---------- state ---------- */
  let current = null, known = false, x = 0, y = 0, oldX = 0, oldY = 0, quiet = false;
  let lastMove = -Infinity, frame = 0, last = 0, clock = 0;

  const wipe = () => {
    for (const t of targets) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.buffer); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT);
  };
  const leave = () => {
    cancelAnimationFrame(frame); frame = 0;
    queue = []; previous = null; known = false; current = null; lastMove = -Infinity;
    if (!gl.isContextLost()) wipe();
  };

  const sectionPigment = () => {
    const line = innerHeight * .5;
    let pick = stops[0].pigment;
    for (const s of stops) if (s.el.getBoundingClientRect().top <= line) pick = s.pigment;
    // The footer never reaches mid-screen, so take it at the very bottom.
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) pick = stops.at(-1).pigment;
    return pick;
  };

  const tick = stamp => {
    frame = requestAnimationFrame(tick);
    if (gl.isContextLost()) return;
    const dt = last ? Math.max(0, Math.min(.05, (stamp - last) / 1000)) : 1 / 60;
    last = stamp; clock += dt;
    const goal = sectionPigment();
    current = current ? mix(current, goal, -Math.expm1(-dt / .28)) : goal;
    const now = performance.now();
    const t = Math.max(0, Math.min(1, ((now - lastMove) / 1000 - .08) / .16));
    const idle = known ? t * t * (3 - 2 * t) : 0;
    const strength = quiet ? .12 : 1;

    gl.useProgram(field.p);
    gl.viewport(0, 0, W, H);
    const steps = dt > 0 ? Math.max(1, Math.min(3, Math.floor((dt + .001) * 60))) : 0;
    for (let i = 0; i < steps; i++) {
      const step = dt / steps;
      const count = consume(now);
      gl.bindTexture(gl.TEXTURE_2D, targets[0].texture);
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets[1].buffer);
      gl.uniform2f(field.u('uCss'), innerWidth, innerHeight);
      gl.uniform2f(field.u('uGrid'), W, H);
      gl.uniform1f(field.u('uTime'), clock);
      gl.uniform1f(field.u('uDt'), step);
      gl.uniform1f(field.u('uSize'), 1);
      gl.uniform1f(field.u('uStrength'), strength);
      gl.uniform1i(field.u('uCount'), count);
      gl.uniform4fv(field.u('uSegments'), segments);
      gl.uniform3fv(field.u('uPigments'), pigments);
      gl.uniform1fv(field.u('uWeights'), weights);
      gl.uniform4f(field.u('uIdle'), x, y, IDLE_RATE * DECAY * -Math.expm1(-step / DECAY) * idle * strength, 11);
      gl.uniform3fv(field.u('uIdleColor'), current.rgb);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      targets.reverse();
    }

    const jump = Math.hypot(x - oldX, y - oldY) > MAX_JUMP;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(display.p);
    gl.bindTexture(gl.TEXTURE_2D, targets[0].texture);
    gl.uniform2f(display.u('uHeadPointer'), x, y);
    gl.uniform2f(display.u('uHeadPrevious'), jump ? x : oldX + (x - oldX) * idle, jump ? y : oldY + (y - oldY) * idle);
    gl.uniform2f(display.u('uHeadCss'), innerWidth, innerHeight);
    gl.uniform3fv(display.u('uHeadColor'), current.rgb);
    gl.uniform1f(display.u('uHeadEmit'), known ? strength : 0);
    gl.uniform1f(display.u('uHeadSize'), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !fine.matches || still.matches) return;
    // The intro has its own lens instead of the trail.
    if (e.target instanceof Element && e.target.closest('#intro, header')) { if (known || frame) leave(); return; }
    const now = performance.now();
    if (!current) current = sectionPigment();
    if (now - lastMove > 250) { queue = []; previous = null; if (known) known = false; }
    lastMove = now;
    for (const s of (e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e])) {
      if (queue.length === CAPACITY) { queue.shift(); previous = null; }
      queue.push({ x: s.clientX, y: s.clientY, time: s.timeStamp, rgb: current.rgb });
    }
    oldX = known ? x : e.clientX; oldY = known ? y : e.clientY;
    x = e.clientX; y = e.clientY; known = true;
    quiet = e.target instanceof Element && !!e.target.closest('a,button,input,textarea,select,[contenteditable=true]');
    if (!frame) { last = 0; frame = requestAnimationFrame(tick); }
  }, { passive: true });
  addEventListener('pointerout', e => { if (!e.relatedTarget) leave(); });
  addEventListener('blur', leave);
  addEventListener('keydown', leave);
  addEventListener('touchstart', leave, { passive: true });
  document.addEventListener('visibilitychange', leave);
  fine.addEventListener('change', leave);
  still.addEventListener('change', leave);
  addEventListener('resize', () => { leave(); resize(); }, { passive: true });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); leave(); });
  canvas.addEventListener('webglcontextrestored', build);
  build();
})();

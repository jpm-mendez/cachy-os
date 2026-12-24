// Portrait and the lettering sweeping behind her. Geometry, speed and fades
// follow the finale of denoax/cachyos-amethyst-dotfiles; the code and the
// matte (media/scene.webp, made from our own wallpaper) are this site's.
(() => {
  const intro = document.getElementById('intro');
  const canvas = intro.querySelector('.scene-canvas');
  const options = { alpha: false, antialias: false, depth: false };
  const gl2 = canvas.getContext('webgl2', options);
  const gl = gl2 || canvas.getContext('webgl', options);
  if (!gl) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const SPEED = 34;                 // units per second on a 1200-wide portrait
  const smooth = v => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };

  const fragment = `precision highp float;
  uniform sampler2D uScene,uInk;
  uniform vec2 uRes,uCss,uOrigin;uniform float uScale,uCompact,uPeriod,uPhase,uNod;uniform vec3 uAccent;
  vec3 sampleAt(vec2 p){
    vec2 uv=p/vec2(1200.,675.);
    float inside=step(0.,uv.x)*step(uv.x,1.)*step(-.03,uv.y)*step(uv.y,1.);
    return texture2D(uScene,clamp(uv,0.,1.)).rgb*inside;
  }
  void main(){
    vec2 css=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes*uCss;
    vec2 p=(css-uOrigin)/uScale;
    // the SVG banner's nod, undone for the lookup
    float a=radians(.95)*uNod;vec2 pivot=vec2(876.,607.5);
    vec2 d=p-vec2(-1.2,4.2)*uNod-pivot;
    vec2 q=pivot+mat2(cos(a),sin(a),-sin(a),cos(a))*d;
    vec3 s=sampleAt(q);
    // past the right edge of the artwork still counts as her
    float matte=max(s.g,step(1199.,q.x));
    // tall screens end the artwork mid-page, so it fades out there
    vec3 art=s.r*(1.-uCompact*smoothstep(590.,672.,q.y))*mix(1.,smoothstep(0.,70.,q.y),uCompact)*mix(vec3(1.),uAccent,s.b*.9);

    float t=clamp((p.x+160.)/1520.,0.,1.);
    float curve=567.-369.*t*t*(3.-2.*t)+50.*uCompact;
    float slope=-369.*6.*t*(1.-t)/1520.;
    float band=.5-(p.y-curve)/(sqrt(1.+slope*slope)*70.);
    vec2 letters=texture2D(uInk,vec2(fract(p.x/uPeriod+uPhase),clamp(1.-band,0.,1.))).rg;
    float amount=clamp(letters.r+letters.g,0.,1.)*step(0.,band)*step(band,1.)*(1.-matte);
    amount*=1.-smoothstep(.846,.982,css.x/uCss.x);
    float accent=letters.r/max(.001,letters.r+letters.g);
    gl_FragColor=vec4(mix(art,mix(vec3(.94),uAccent,accent),amount),1.);
  }`;

  const ink = document.createElement('canvas'), pen = ink.getContext('2d');
  const scene = new Image();
  let program, u, textures, period = 1, label = '', phase = .11, last = 0, frame = 0, visible = true, ready = false;

  const texture = (unit, source) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    // mipmaps keep fine strands smooth when the artwork is shown small
    if (gl2 && unit === 0) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
  };

  // one repeat of "THEME  /  CACHYOS  /  ": theme word in red, the rest in green
  const letter = (name, sharp) => {
    const font = '500 132px "Ribbon Inter", Inter, sans-serif';
    pen.font = font;
    const first = `${name.toUpperCase()}  /  `, second = 'CACHYOS  /  ';
    const offset = pen.measureText(first).width;
    const width = Math.ceil(offset + pen.measureText(second).width);
    const scale = Math.min(sharp, gl.getParameter(gl.MAX_TEXTURE_SIZE) / width);
    ink.width = Math.floor(width * scale); ink.height = Math.floor(214 * scale);
    pen.setTransform(ink.width / width, 0, 0, ink.height / 214, 0, 0);
    pen.fillStyle = '#000'; pen.fillRect(0, 0, width, 214);
    pen.font = font;
    pen.fillStyle = '#f00'; pen.fillText(first, 0, 153);
    pen.fillStyle = '#0f0'; pen.fillText(second, offset, 153);
    period = width * 70 / 214;
    texture(1, ink);
  };

  const theme = () => {
    const root = getComputedStyle(document.documentElement);
    return {
      name: document.querySelector('.swatch.active')?.title || 'Amethyst',
      color: [1, 3, 5].map(i => parseInt(root.getPropertyValue('--accent').trim().slice(i, i + 2), 16) / 255),
    };
  };

  const draw = stamp => {
    frame = 0;
    if (!ready || gl.isContextLost()) return;
    const { name, color } = theme();
    const moving = !still.matches && visible && !document.hidden && intro.style.visibility !== 'hidden';
    const dt = last && moving ? Math.min(.05, (stamp - last) / 1000) : 0;
    last = moving ? stamp : 0;

    const w = intro.clientWidth, h = intro.clientHeight;
    const dpr = Math.min(devicePixelRatio, 2, 3840 / w, 2160 / h);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    // same framing as the reference: wide screens fit her, tall ones move her up
    const t = smooth((w / h - .9) / .58);
    const wide = Math.min(w / 1090, h / 630), tall = Math.min(w / 704, h / 672);
    const s = tall + (wide - tall) * t, anchor = 787 - 170 * t;
    // letters are drawn close to the size they appear, so edges stay smooth
    const sharp = Math.max(.5, Math.min(3, Math.ceil(s * dpr * 70 / 214 * 5) / 4));
    if (`${name} ${sharp}` !== label) { label = `${name} ${sharp}`; letter(name, sharp); }
    phase = (1 + phase - dt * SPEED / period) % 1;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform2f(u.uCss, w, h);
    gl.uniform2f(u.uOrigin, w * .5 - anchor * s, Math.max(0, h * .48 - 316 * s) * t + (1 - t) * Math.min(84, h * .1));
    gl.uniform1f(u.uScale, s);
    gl.uniform1f(u.uCompact, 1 - t);
    gl.uniform1f(u.uPeriod, period);
    gl.uniform1f(u.uPhase, phase);
    gl.uniform1f(u.uNod, still.matches ? 0 : (1 - Math.cos(stamp / 6000 * 2 * Math.PI)) / 2);
    gl.uniform3fv(u.uAccent, color);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    intro.classList.add('has-scene');
    if (moving) frame = requestAnimationFrame(draw);
  };
  const wake = () => { if (!frame) frame = requestAnimationFrame(draw); };

  const build = () => {
    program = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    u = Object.fromEntries(['uScene', 'uInk', 'uRes', 'uCss', 'uOrigin', 'uScale', 'uCompact', 'uPeriod', 'uPhase', 'uNod', 'uAccent']
      .map(name => [name, gl.getUniformLocation(program, name)]));
    gl.uniform1i(u.uScene, 0); gl.uniform1i(u.uInk, 1);
    textures = [gl.createTexture(), gl.createTexture()];
    texture(0, scene);
    label = ''; ready = true; wake();
  };

  scene.addEventListener('load', () => {
    document.fonts.load('500 132px "Ribbon Inter"').catch(() => {}).then(build);
  });
  scene.src = 'media/scene.webp?v=11';
  addEventListener('themechange', wake);
  addEventListener('resize', wake, { passive: true });
  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', wake);
  still.addEventListener('change', wake);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(intro);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; intro.classList.remove('has-scene'); });
  canvas.addEventListener('webglcontextrestored', build);
})();

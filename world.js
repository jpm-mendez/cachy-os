// The trip from the intro to the recordings: a lake, a lit path, and an orb on
// the horizon, drawn in one fragment shader in the chosen theme colour.
(() => {
  const canvas = document.getElementById('world');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
  if (!gl) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const demo = document.getElementById('demo');

  const fragment = `precision highp float;
  uniform vec2 uRes;uniform float uTravel,uTime;uniform vec3 uAccent;
  float hash(float n){return fract(sin(n*127.1)*43758.5453);}
  float noise(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(hash(i),hash(i+1.),f);}
  float ridge(float x){return noise(x)*.62+noise(x*2.7)*.26+noise(x*7.3)*.12;}
  float bend(float z){return sin(z*1.15)*.34+sin(z*2.9)*.09;}

  // sky, orb and six ridge layers that grow and slide past as we travel
  vec3 land(vec2 p){
    vec3 col=mix(vec3(.028,.022,.045),vec3(.012,.010,.022),clamp(p.y*2.2,0.,1.));
    float orb=length(p-vec2(0.,.085));
    col+=uAccent*(.34*exp(-orb*6.5)+.9*smoothstep(.034,.012,orb)+.25*exp(-orb*30.));
    for(int i=0;i<6;i++){
      float k=float(i),phase=fract(k/6.-uTravel*.16);       // 0 = near, 1 = far
      float depth=.55+phase*3.2,id=floor(k/6.-uTravel*.16)*7.+k;
      float x=p.x*depth/clamp(uRes.x/uRes.y/1.8,.3,1.); // pull the hills in on tall screens
      float side=smoothstep(.22,1.35,abs(x));
      float top=side*(.07+.34*ridge(x*2.3+id*13.7))/depth;
      float base=-.012/depth;
      float inside=smoothstep(top+.002,top-.002,p.y)*step(base,p.y)*smoothstep(0.,.1,phase)*side;
      float rim=exp(-max(0.,top-p.y)*depth*24.);
      vec3 rock=mix(uAccent*.16,vec3(.022,.018,.036),phase)+uAccent*rim*(.55-.38*phase);
      // the nearest layers must hide the farther ones, so paint by depth
      col=mix(col,rock,inside*(1.-.45*phase));
    }
    return col;
  }

  void main(){
    vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;p.y-=.06;
    vec3 col;
    if(p.y>=0.){col=land(p);}
    else{
      float z=.17/(-p.y+.004),wz=z+uTravel*2.4,x=p.x*z;
      float wave=sin(wz*9.+uTime*1.1+sin(x*3.))*.5+sin(wz*23.-uTime*1.7+x*7.)*.25;
      vec2 mirror=vec2(p.x+wave*.011*min(1.,-p.y*6.),-p.y+wave*.006);
      col=land(mirror)*(.62+.14*wave)*(1.-.35*clamp(-p.y*1.6,0.,1.));
      // glints
      float row=floor(wz*14.),glint=step(.86,hash(row))*smoothstep(.55,.95,noise(x*5.+row*3.1));
      col+=uAccent*glint*.22*exp(-z*.18);
      // the winding path: three strands that sway with distance
      float centre=bend(wz)-bend(uTravel*2.4+.25);
      for(int i=0;i<3;i++){
        float off=(float(i)-1.)*.035+.008*sin(wz*6.+float(i)*2.+uTime);
        float d=abs(x-centre-off)/z;
        col+=(uAccent*.55+vec3(.12))*(exp(-d*d*260000.)*.85+exp(-d*d*4000.)*.09)*exp(-z*.16)*smoothstep(0.,.03,-p.y);
      }
    }
    // drifting squares
    for(int i=0;i<14;i++){
      float k=float(i),f=fract(hash(k)-uTravel*.11-uTime*.008);
      float depth=.25+f*2.5;
      vec2 c=vec2((hash(k+3.)-.5)*1.6,-.05-.11*hash(k+9.)+.01*sin(uTime+k))/depth;
      vec2 d=abs(p-c);float s=.006/depth;
      col+=uAccent*(1.-smoothstep(s*.7,s,max(d.x,d.y)))*.55*smoothstep(0.,.2,f)*(1.-f);
    }
    col+=(hash(dot(gl_FragCoord.xy,vec2(.013,.791)))-.5)/160.;
    gl_FragColor=vec4(col,1.);
  }`;

  let program, uRes, uTravel, uTime, uAccent;
  const build = () => {
    program = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s));
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    [uRes, uTravel, uTime, uAccent] = ['uRes', 'uTravel', 'uTime', 'uAccent'].map(n => gl.getUniformLocation(program, n));
    return true;
  };
  if (!build()) return;
  document.documentElement.classList.add('has-world');

  const rgb = () => {
    const hex = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  };
  let color = rgb(), goal = color, travel = scrollY / innerHeight, frame = 0, last = 0;

  const resize = () => {
    const scale = Math.min(1, 1280 / innerWidth);
    canvas.width = Math.round(innerWidth * scale);
    canvas.height = Math.round(innerHeight * scale);
  };
  const tick = stamp => {
    frame = 0;
    // fades away once the recordings section scrolls off
    const shown = Math.max(0, Math.min(1, (demo.getBoundingClientRect().bottom - innerHeight * .25) / (innerHeight * .6)));
    canvas.style.opacity = shown;
    if (!shown || document.hidden || gl.isContextLost()) { last = 0; return; }
    const dt = last ? Math.min(.05, (stamp - last) / 1000) : 1 / 60;
    last = stamp;
    const ease = still.matches ? 1 : 1 - Math.exp(-dt * 6);
    travel += (scrollY / innerHeight - travel) * ease;
    color = color.map((c, i) => c + (goal[i] - c) * ease);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTravel, travel);
    gl.uniform1f(uTime, still.matches ? 0 : stamp / 1000);
    gl.uniform3fv(uAccent, color);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!still.matches) frame = requestAnimationFrame(tick);
  };
  const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };
  addEventListener('themechange', () => { goal = rgb(); wake(); });
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', () => { resize(); wake(); }, { passive: true });
  document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); document.documentElement.classList.remove('has-world'); });
  canvas.addEventListener('webglcontextrestored', () => { if (build()) { document.documentElement.classList.add('has-world'); wake(); } });
  resize(); wake();
})();

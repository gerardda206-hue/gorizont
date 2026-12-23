// Космос: северное сияние, звёзды и система живых планет. Знает только про числа и рисование.
// planets: [{ id, seed, life 0–1, sea, coast, land, dry, atmo, ring }]
const NOISE = `
float sst(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
float hash(ivec3 p){uvec3 q=uvec3(p)*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15;return float(n)*2.3283064e-10;}
float noise(vec3 x){vec3 l=floor(x),f=x-l;ivec3 i=ivec3(l);f=f*f*f*(f*(f*6.-15.)+10.);
return mix(mix(mix(hash(i),hash(i+ivec3(1,0,0)),f.x),mix(hash(i+ivec3(0,1,0)),hash(i+ivec3(1,1,0)),f.x),f.y),
mix(mix(hash(i+ivec3(0,0,1)),hash(i+ivec3(1,0,1)),f.x),mix(hash(i+ivec3(0,1,1)),hash(i+ivec3(1,1,1)),f.x),f.y),f.z);}
// u1 всегда 1: из-за неё компилятор не разворачивает циклы, и первый запуск намного быстрее
uniform int u1;
float fbm(vec3 p,int n){float a=.5,s=0.,w=0.;for(int i=0;i<n*u1;i++){s+=a*noise(p);w+=a;p=p*2.03+vec3(1.7,9.2,3.1);a*=.52;}return s/w;}`;
const HEAD = '#version 300 es\nprecision highp float;precision highp int;';
const VS = `${HEAD}in vec2 a;uniform vec4 box;out vec2 p;void main(){p=a;gl_Position=vec4(box.xy+a*box.zw,0,1);}`;

// Поверхность планеты один раз запекается в текстуру: высота, влажность, облака, города
const BAKE = `${HEAD}in vec2 p;uniform float seed;out vec4 o;${NOISE}
void main(){float lon=p.x*3.14159265,lat=(p.y*.5+.5)*3.14159265;vec3 q=vec3(cos(lon)*sin(lat),cos(lat),sin(lon)*sin(lat)),s=vec3(seed*7.3,seed*3.1,seed*5.7);
vec3 w=vec3(fbm(q*1.6+s,4),fbm(q*1.6+s+5.2,4),fbm(q*1.6+s+9.7,4))-.5;
float h=fbm(q*1.75+s+w*1.5,8);float r=1.-abs(2.*fbm(q*3.6+s+w*2.,6)-1.);h=sst(.27,.73,h)*.84+r*r*.16;
float m=sst(.3,.7,fbm(q*2.6-s+w,5));
vec3 c=q*vec3(1.6,3.1,1.6)+s*1.3;float cl=fbm(c+2.1*(vec3(fbm(c+3.,4),fbm(c+7.,4),fbm(c+1.,4))-.5),7);
float t=sst(.56,.8,noise(q*46.+s))*sst(.4,.62,fbm(q*7.+s,3))+.6*sst(.74,.9,noise(q*95.-s))*sst(.42,.6,fbm(q*5.+s,3));
o=vec4(h,m,cl,clamp(t,0.,1.));}`;

const PLANET = `${HEAD}in vec2 p;out vec4 o;uniform sampler2D tex;uniform float ext,px,life,spin,time,ring,fade;uniform vec3 L,sea,coast,land,dry,atmo;${NOISE}
vec4 T(vec2 u,float l){return textureLod(tex,u,l);}
void main(){vec2 v=p*ext;float d=length(v),aa=1.5/px;vec4 c=vec4(0);
vec3 A=normalize(vec3(L.xy,L.z));
if(d<1.+aa){float z=sqrt(max(0.,1.-d*d));vec3 n=vec3(v,z);
 float ct=cos(.38),st=sin(.38);vec3 q=vec3(n.x*ct+n.y*st,-n.x*st+n.y*ct,n.z);float cs=cos(spin),ss=sin(spin);vec3 g=vec3(q.x*cs+q.z*ss,q.y,-q.x*ss+q.z*cs);
 float sl=sqrt(max(1e-4,1.-g.y*g.y));vec2 u=vec2(atan(g.z,g.x)/6.2831853+.5,acos(clamp(g.y,-1.,1.))/3.14159265);
 float lod=max(0.,log2(1024./(6.2831853*px))+.35/max(z,.25)-.4);
 vec4 s=T(u,lod);float h=s.r;float e=max(1./1024.,.9/(px*3.));
 float wake=sst(.12,.5,life),green=sst(.22,.68,life),sky=sst(.3,.75,life),city=sst(.45,.85,life);
 float level=mix(-.05,.5,wake),water=sst(level+.012,level-.012,h);
 float dx=T(u+vec2(e/sl*.5,0),lod).r-T(u-vec2(e/sl*.5,0),lod).r,dy=T(u+vec2(0,e),lod).r-T(u-vec2(0,e),lod).r;
 vec3 ax=vec3(-st,ct,0),tx=normalize(cross(n,ax)),ty=-normalize(ax-n*dot(ax,n)+1e-5);
 vec3 nb=normalize(n-(tx*dx+ty*dy)*(1.-water*.96)*mix(5.2,3.4,green));
 float gr=px>90.?noise(g*60.)*.5+noise(g*140.)*.5:.5;
 vec3 rock=mix(vec3(.13,.125,.14),vec3(.55,.52,.5),sst(.1,.95,h))*(.8+.4*gr);
 float up=clamp((h-level)/(1.-level),0.,1.);vec3 grd=mix(dry,land,sst(.25,.7,s.g-.35*up));grd=mix(coast,grd,sst(0.,.07,up));grd=mix(grd,rock*1.1,sst(.45,.8,up));
 float ice=sst(.8,.92,abs(g.y)+(h-.5)*.22);grd*=.75+.5*gr*(.6+h);
 vec3 lnd=mix(rock,grd,green);vec3 oc=mix(sea*.32,mix(sea,coast,.35),sst(level-.32,level,h));vec3 alb=mix(lnd,oc,water);alb=mix(alb,vec3(.88,.94,1.),ice*wake*.95);
 float mu=dot(nb,A),nl=dot(n,A);float day=sst(-.12,.32,nl);float li=max(0.,mu)*1.25*day+.012;
 vec2 uc=u+vec2(time*.0016,0);float cr=T(uc,lod).b;float cov=mix(.66,.5,sky);float cl=sst(cov,cov+.17,cr)*sky;
 float sh=sst(cov,cov+.17,T(uc+vec2(A.x,-A.y)*.008,lod).b)*sky;
 vec3 H=normalize(A+vec3(0,0,1));float sp=pow(max(0.,dot(n,H)),70.)*water*wake*(1.-cl)*.9+pow(max(0.,dot(n,H)),12.)*water*wake*.12;
 vec3 col=alb*li*(1.-sh*.45)+vec3(1.,.95,.85)*sp*day;
 col=mix(col,vec3(1.)*(max(0.,nl)*1.2*day+.015),cl*.93);
 float nt=1.-sst(-.2,.12,nl);float lamp=s.a;if(px>90.)lamp*=.55+.9*step(.45,noise(g*210.));
 col+=vec3(1.,.72,.38)*lamp*(1.-water)*(1.-ice)*nt*city*(1.-cl*.75)*1.7;
 float la=abs(q.y),au=exp(-pow((la-.8-.03*sin(u.x*38.+time*.3))/.05,2.))*nt*sst(.55,.95,life)*(.5+.5*noise(vec3(u.x*46.,time*.35,la*4.)));col+=mix(vec3(.15,1.,.68),vec3(.6,.35,1.),sst(.8,.9,la))*au*.75;
 float rim=pow(1.-z,2.6);col+=atmo*rim*(.1+1.25*sst(-.35,.6,nl))*mix(.12,1.,sky);col=mix(col,atmo*day,rim*.35*sky);
 col=1.-exp(-col*1.55);col=pow(col,vec3(.9));c=vec4(col,1.)*sst(1.+aa,1.-aa,d);}
float hal=d>1.-aa?exp(-(d-1.)*13.)*.62+exp(-(d-1.)*4.6)*.17:0.;hal*=sst(ext,1.,d)*sst(-.75,.75,dot(normalize(vec3(v,.12)),A))*mix(.1,1.,sky_());c+=vec4(atmo*hal,hal*.35)*(1.-c.a);
if(ring>0.){vec2 r=mat2(.96,-.28,.28,.96)*v;r.y/=.27;float R=length(r);float b=sst(1.32,1.38,R)*sst(2.12,2.04,R);b*=.34+.66*noise(vec3(R*26.,3.,1.));b*=1.-.85*sst(.03,.0,abs(R-1.76));
 float back=step(0.,r.y);float vis=back>0.?1.-c.a:1.;float lit=.3+.7*sst(-1.4,1.2,dot(vec3(v,0),A));vec4 rc=vec4(mix(atmo,vec3(1.),.45)*lit,1.)*b*.62*ring*mix(.35,1.,wake_());c=mix(c,c*(1.-rc.a)+rc,vis);}
o=c*fade;}`.replaceAll('sky_()', 'sst(.3,.75,life)').replaceAll('wake_()', 'sst(.12,.5,life)');

const STAR = `${HEAD}in vec2 p;out vec4 o;uniform float time,power,fade;${NOISE}
void main(){float d=length(p)*5.5;vec3 q=vec3(normalize(p+1e-5)*1.7,time*.12);float f=fbm(q*2.+vec3(0,0,d*.25),4);
vec3 col;{float z=sqrt(max(0.,1.-d*d));float g=fbm(vec3(p*22.,z*3.+time*.1),5);col=mix(vec3(.42,.98,.9),vec3(1.,1.,.97),sst(.1,.85,z))*(.95+.1*g);}
float gl=exp(-max(0.,d-1.)*2.6)*.75+exp(-max(0.,d-1.)*.75)*.3*(.55+.9*f);vec3 hc=mix(vec3(.25,.95,.85),vec3(.45,.35,1.),sst(1.,4.6,d));
float edge=sst(5.5,3.2,d);col=mix(hc*gl*edge*(.55+.6*power),col,sst(1.03,.95,d));float a=mix(gl*edge*.5,1.,sst(1.03,.95,d));o=vec4(col,a)*fade;}`;

const AURORA = `${HEAD}in vec2 p;out vec4 o;uniform float time,asp,glow;${NOISE}
void main(){vec2 u=vec2(p.x*asp,p.y);vec3 c=vec3(.006,.010,.027)+vec3(.010,.012,.036)*sst(1.,-1.,p.y);
float nb=fbm(vec3(u*1.3+vec2(3.,time*.004),1.),5);c+=vec3(.065,.03,.135)*pow(nb,3.)*1.5+vec3(.006,.055,.075)*pow(fbm(vec3(u*1.1-4.,7.),4),3.)*1.4;
for(int i=0;i<3;i++){float k=float(i);float w=fbm(vec3(u.x*.9+k*4.3,time*.022+k,k),4)-.5;float base=.30+k*.2+w*1.05+u.x*(.22-.2*k);float y=u.y-base;
float ray=.35+.65*noise(vec3(u.x*9.+w*13.+k*9.,time*.13,k*3.))*(.6+.8*noise(vec3(u.x*31.+w*30.,time*.2,k)));
float b=sst(-.05,.035,y)*exp(-max(0.,y)*(2.9-.4*k));vec3 hue=mix(vec3(.05,.85,.62),mix(vec3(.12,.55,.95),vec3(.5,.22,.95),sst(.2,.75,y)),sst(.02,.42,y));
c+=hue*b*ray*(.23-.05*k)*sst(.02,.35,fbm(vec3(u.x*.7-time*.012,k*5.,2.),3)-.22)*glow;}
c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.012;o=vec4(c,1);}`;

const hex = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 1.6);
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const lerp = (a, b, t) => a + (b - a) * t;
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Шейдеры собираются в фоне: ready() не ждёт, а только спрашивает
function program(gl, fs) {
  const ext = gl.getExtension('KHR_parallel_shader_compile'), pr = gl.createProgram(), all = [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(pr, x); return x; });
  gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
  let ok = false; const loc = {}, f = (n) => (loc[n] ??= gl.getUniformLocation(pr, n));
  return {
    ready() {
      if (ok) return true;
      if (ext && !gl.getProgramParameter(pr, ext.COMPLETION_STATUS_KHR)) return false;
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(all.map((x) => gl.getShaderInfoLog(x)).join('') + gl.getProgramInfoLog(pr));
      return (ok = true);
    },
    use: () => { gl.useProgram(pr); gl.uniform1i(f('u1'), 1); }, n1: (n, x) => gl.uniform1f(f(n), x), n3: (n, v) => gl.uniform3f(f(n), ...v), n4: (n, ...v) => gl.uniform4f(f(n), ...v),
  };
}
function context(canvas, alpha, again) {
  const gl = canvas.getContext('webgl2', { alpha, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const quad = () => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); // iPhone забирает видеопамять у свёрнутых приложений: собираем всё заново
  canvas.addEventListener('webglcontextrestored', () => { quad(); again(); });
  quad(); return gl;
}

// ---------- фон ----------
export function backdrop(host) {
  const au = document.createElement('canvas'), st = document.createElement('canvas'), near = document.createElement('canvas');
  au.className = 'aurora'; st.className = 'stars'; near.className = 'stars near'; host.append(au, st, near);
  let pr = null, last = 0; const gl = context(au, false, () => { pr = program(gl, AURORA); });
  if (gl) pr = program(gl, AURORA);
  const size = () => {
    const W = innerWidth, H = innerHeight, D = Math.min(devicePixelRatio || 1, 3);
    au.width = Math.round(W * .5); au.height = Math.round(H * .5);
    for (const [c, n, big] of [[st, 230, 1], [near, 46, 1.7]]) {
      c.width = W * D; c.height = (H + 160) * D; const x = c.getContext('2d'); x.scale(D, D); let s = big * 97;
      const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < n * Math.max(1, W * H / 330000); i++) { const r = (.35 + rnd() ** 4 * 1.0) * big * .8; x.globalAlpha = .25 + rnd() * .7; x.fillStyle = ['#fff', '#cfe6ff', '#ffe9d2', '#d9ccff'][Math.floor(rnd() * 4)]; x.beginPath(); x.arc(rnd() * W, rnd() * (H + 160), r, 0, 7); x.fill(); }
    }
    last = 0;
  };
  const draw = (t) => { if (!pr || gl.isContextLost() || (t - last < 40 && last)) return; try { if (!pr.ready()) return; } catch (e) { console.warn(e.message); pr = null; return; } last = t; au.classList.add('on'); gl.viewport(0, 0, au.width, au.height); pr.use(); pr.n4('box', 0, 0, 1, 1); pr.n1('time', (still() ? 0 : t / 1000) + 40); pr.n1('asp', au.width / au.height); pr.n1('glow', 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  addEventListener('resize', size); size();
  return { draw, scroll: (y) => { st.style.transform = `translate3d(0,${-Math.min(y * .06, 150)}px,0)`; near.style.transform = `translate3d(0,${-Math.min(y * .16, 158)}px,0)`; } };
}

// ---------- система ----------
export function system({ canvas, orbits, planets, inset, onmove, onfront }) {
  const N = planets.length, STEP = Math.PI * 2 / N, gl = context(canvas, true, () => build());
  if (!gl) return null;
  let P, S, B, texs, loaded; const build = () => { P = program(gl, PLANET); S = program(gl, STAR); B = program(gl, BAKE); texs = []; loaded = false; };
  build();
  const bake = (pl) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1024, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, 1024, 512); B.use(); B.n4('box', 0, 0, 1, 1); B.n1('seed', pl.seed); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
    gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    texs.push(t);
  };
  const look = planets.map((p) => Object.fromEntries(['sea', 'coast', 'land', 'dry', 'atmo'].map((k) => [k, hex(p[k])])));
  const life = planets.map((p) => (still() ? p.life : 0));
  let W = 0, H = 0, D = 1, angle = 0, target = 0, held = false, vel = 0, focus = 0, focusTo = 0, push = 0, who = 0, born = performance.now(), prev = born, front = -1, slow = 0, swap = 1, moving = true;
  const R = [.96, 1.05, 1, .95, 1.06, 1, 1.03];
  const geo = () => ({ cx: W / 2, cy: H * .475, k: Math.min(W, 470) / 390 });
  const at = (i, a) => { // место планеты: круговая орбита, камера сверху-спереди, с перспективой
    const { cx, cy, k } = geo(), th = Math.PI / 2 + i * STEP + a, r = 130 * R[i % R.length] * k, X = Math.cos(th) * r, Z = Math.sin(th) * r, s = 420 * k / (420 * k - Z);
    return { x: cx + X * s, y: cy + Z * .72 * s, s, z: Z / r, r: 29 * k * s ** 1.65, X, Z };
  };
  const size = () => {
    if (!canvas.clientWidth) return; W = canvas.clientWidth; H = canvas.clientHeight; D = Math.min(devicePixelRatio || 1, slow > 1 ? 1.25 : 2.5); canvas.width = W * D; canvas.height = H * D;
    orbits.width = W * D; orbits.height = H * D; const x = orbits.getContext('2d'); x.scale(D, D); const { cx, cy, k } = geo();
    for (const q of [.955, 1.005, 1.055]) for (let i = 0; i < 180; i++) {
      const pt = (j) => { const th = j / 180 * Math.PI * 2, r = 130 * q * k, Z = Math.sin(th) * r, s = 420 * k / (420 * k - Z); return [cx + Math.cos(th) * r * s, cy + Z * .72 * s, Z / r]; };
      const a = pt(i), b = pt(i + 1); x.strokeStyle = `rgba(150,215,235,${.05 + .15 * (a[2] * .5 + .5) ** 1.5})`; x.lineWidth = .6 + .5 * (a[2] * .5 + .5); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke();
    }
  };
  const quad = (pr, x, y, r, ext) => pr.n4('box', x / W * 2 - 1, 1 - y / H * 2, r * ext / W * 2, r * ext / H * 2);
  function draw(t, full) { // full: идёт движение, рисуем каждый кадр
    if (gl.isContextLost()) return;
    if (canvas.clientWidth !== W || canvas.clientHeight !== H) size();
    if (!W) return;
    if (!loaded) { // сначала программы, потом по одной планете за кадр
      if (P.ready() && S.ready() && B.ready()) { if (texs.length < N) bake(planets[texs.length]); else { loaded = true; born = prev = t; } }
      if (!loaded) return onmove?.(planets.map((p, i) => { const q = at(i, angle); return { i, ...q, sx: q.x, sy: q.y, sr: q.r, fade: .6 }; }), 0);
    }
    const dt = Math.min(full ? .05 : .12, (t - prev) / 1000), raw = t - prev; prev = t;
    if (full && raw > 45 && raw < 400 && t - born > 3000) { if (++slow === 50) { slow = 51; size(); } } // слабый телефон: снижаем чёткость, а не плавность
    if (still()) { angle = target; focus = focusTo; } else {
      if (!held) { vel += ((target - angle) * 70 - vel * 13) * dt; angle += vel * dt; }
      for (let i = 0; i < 3; i++) { push += ((focusTo - focus) * 85 - push * 18.4) * dt / 3; focus += push * dt / 3; } // пружина без отскока: её можно развернуть на полпути
      if (Math.abs(focusTo - focus) < .002 && Math.abs(push) < .03) { focus = focusTo; push = 0; }
    }
    swap = Math.min(1, swap + dt / .5);
    planets.forEach((p, i) => { life[i] += (p.life - life[i]) * (still() ? 1 : Math.min(1, dt * 1.6)); });
    const f = Math.max(0, Math.min(1, focus)), intro = still() ? 1 : 1 - (1 - Math.min(1, (t - born) / 1600)) ** 4, { cx, cy, k } = geo(), time = still() ? 40 : t / 1000;
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const list = planets.map((p, i) => { const q = at(i, angle + (1 - intro) * -1.5); if (!still()) { q.x += Math.sin(time * .43 + i * 2.1) * 1.6 * k; q.y += Math.sin(time * .61 + i * 1.7) * 2.6 * k; } return { i, ...q }; }); // лёгкое парение
    const star = () => { S.use(); quad(S, cx, cy - f * 120, 25 * k, 5.5); S.n1('time', time); S.n1('power', .7); S.n1('fade', (1 - f) * intro); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    let sun = false; const me = list[who];
    for (const q of [...list].sort((a, b) => (a.i === who && focus > 0 ? 1 : b.i === who && focus > 0 ? -1 : a.Z - b.Z))) {
      if (!sun && (q.Z > 0 || (q.i === who && focus > 0))) { star(); sun = true; }
      const p = planets[q.i], mine = q.i === who; let { x, y, r } = q, fade = intro;
      if (mine) { const w = Math.min(W, 470); x = lerp(x, cx + w * .23, f); y = lerp(y, inset() + 104, f); r = lerp(r, w * .31, f) * (.8 + .2 * swap); fade *= swap; } else if (f) { const dx = x - me.x, dy = y - me.y; x += dx * f * 1.6; y += dy * f * 1.6; r *= 1 + f * .8; fade *= Math.max(0, 1 - f * 1.7); }
      q.sx = x; q.sy = y; q.sr = r; q.fade = fade; if (fade <= 0) continue;
      const sunDir = norm([-q.X, q.Z * .72, -q.Z]), key = [-.62, .42, .42], Lm = norm(key.map((v, j) => v + sunDir[j] * .42 * (1 - f)));
      const c = look[q.i], ext = p.ring ? 2.2 : 1.42;
      P.use(); gl.bindTexture(gl.TEXTURE_2D, texs[q.i]); quad(P, x, y, r * intro, ext); P.n1('ext', ext); P.n1('px', r * D); P.n1('life', life[q.i]); P.n1('spin', time * .075 + q.i * 1.9); P.n1('time', time); P.n1('ring', p.ring ? 1 : 0); P.n1('fade', fade);
      P.n3('L', Lm); for (const n in c) P.n3(n, c[n]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (!sun) star();
    orbits.style.opacity = (1 - f) * intro; moving = focus !== focusTo || swap < 1 || held || Math.abs(target - angle) > .002 || t - born < 2500 || planets.some((p, i) => Math.abs(p.life - life[i]) > .01);
    const now = ((Math.round(-angle / STEP) % N) + N) % N; if (now !== front) { front = now; onfront?.(now); }
    onmove?.(list, f);
  }
  size(); addEventListener('resize', size);
  const api = {
    draw, planets, get front() { return front; }, get busy() { return focus > 0; }, get moving() { return !loaded || moving; },
    to(i) { let d = ((-i * STEP - target) % (Math.PI * 2)); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; target += d; },
    step(n) { target = (Math.round(target / STEP) + n) * STEP; },
    drag(dx) { held = true; const d = -dx / (W * .5) * STEP * 1.35; angle += d; vel = vel * .6 + d * 60 * .4; },
    drop() { if (!held) return; held = false; target = Math.round((angle + vel * .16) / STEP) * STEP; },
    open(i) { if (i !== who && focus > 0) swap = 0; who = i; focusTo = 1; }, close() { focusTo = 0; },
  };
  return api;
}

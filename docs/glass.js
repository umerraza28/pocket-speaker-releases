'use strict';
// A copy of web/glass.js for the download page: it draws only while on screen and answers the pointer.
//  - PcSound keeps how loud the PC was during the last 30 seconds.
//  - Glass draws it: left is 30 seconds ago, right is now.
(() => {
const RATE = 20, SECONDS = 30, KEEP = RATE * (SECONDS + 8);  // Readings a second, and how many to keep.
const clock = () => performance.now() / 1000;

class PcSound {
  constructor() { this.clear(); }
  clear() { this.slots = new Map(); this.last = 0; this.dirty = true; this.next = null; this.shift = null; this.held = null; this.hi = .6; this.span = .28; }
  // level: 0 is -60 dB or less, 1 is full volume. time: seconds on this page's clock.
  put(level, time) {
    const slot = Math.floor(time * RATE);
    this.slots.set(slot, Math.max(level, this.slots.get(slot) || 0));
    if (slot > this.last) this.last = slot;
    if (this.slots.size > KEEP * 1.5) for (const key of this.slots.keys()) if (key < this.last - KEEP) this.slots.delete(key);
    this.dirty = true;
  }
  // Samples that have just arrived over the network. They come in bursts, so time follows the samples, not their arrival.
  samples(pcm, channels, rate) {
    const now = clock(), step = Math.floor(rate / RATE) * channels;
    if (this.next === null || Math.abs(this.next - now) > .6) this.next = now;
    for (let at = 0; at < pcm.length; at += step) {
      const end = Math.min(pcm.length, at + step);
      let sum = 0, n = 0;
      for (let i = at; i < end; i += 7) { sum += pcm[i] * pcm[i]; n++; }
      this.put(loudness(sum / (n || 1)), this.next);
      this.next += (end - at) / channels / rate;
    }
    this.next += (now - this.next) * .01;
  }
  // Readings from the PC: {at: number of the newest one, levels: [0-255, ...] ending with it}.
  readings({at, levels}) {
    const here = clock() * RATE - at;
    // The least delayed answer gives the best match between the two clocks.
    if (this.shift === null || here < this.shift || here > this.shift + 3 * RATE) this.shift = here;
    levels.forEach((v, i) => this.put(v / 255, (at - levels.length + 1 + i + this.shift) / RATE));
  }
  hold(on) { if (on && this.held === null) this.held = clock(); if (!on) this.held = null; }
  now() { return this.held ?? clock(); }
  heard() { const t = this.now() * RATE; for (const [slot, v] of this.slots) if (v > .08 && slot > t - SECONDS * RATE) return true; return false; }
  // Smooth the readings into a coarse and a fine line, and find the range between quiet and loud.
  prepare() {
    const end = this.last, start = end - KEEP, raw = new Float32Array(KEEP + 1);
    for (let i = 0; i <= KEEP; i++) raw[i] = this.slots.get(start + i) || 0;
    this.start = start;
    this.coarse = blur(blur(raw, 8), 7); this.fine = blur(blur(raw, 4), 3);
    const sorted = Array.from(this.coarse.subarray(KEEP - SECONDS * RATE)).filter(v => v > .08).sort((a, b) => a - b);
    if (sorted.length > 8) {
      const hi = sorted[Math.floor(sorted.length * .985)], lo = sorted[Math.floor(sorted.length * .12)];
      this.hi += (hi - this.hi) * .12; this.span += (Math.min(.34, Math.max(.09, (hi - lo) * 1.45)) - this.span) * .12;
    }
    this.dirty = false;
  }
  // Height of the light (0-1) at a moment.
  height(time) {
    if (this.dirty) this.prepare();
    const after = Math.min(1, Math.max(0, (time * RATE - this.last - 8) / 12));  // No news for a while: the sound has stopped.
    if (after === 1) return 0;
    const at = Math.min(KEEP, time * RATE - this.start);
    if (!(at >= 0)) return 0;
    const i = Math.floor(at), f = at - i, j = Math.min(KEEP, i + 1);
    const c = this.coarse[i] * (1 - f) + this.coarse[j] * f, d = this.fine[i] * (1 - f) + this.fine[j] * f;
    const rise = v => Math.min(1.12, Math.max(0, (v - (this.hi - this.span)) / this.span));
    const loud = Math.min(1, c / .12);  // Real silence goes down to nothing.
    return (1 - after) * loud * (.10 + .46 * rise(c) ** 1.2 + .42 * rise(d) ** 1.5);
  }
}
function loudness(meanSquare) { return Math.min(1, Math.max(0, (10 * Math.log10(meanSquare / 1073741824 + 1e-9) + 60) / 60)); }
function blur(line, r) {
  const out = new Float32Array(line.length); let sum = 0, n = 0;
  for (let i = -r; i < line.length; i++) {
    if (i + r < line.length) { sum += line[i + r]; n++; }
    if (i - r - 1 >= 0) { sum -= line[i - r - 1]; n--; }
    if (i >= 0) out[i] = sum / n;
  }
  return out;
}

// A slow swell for the moments without sound to show.
const hash = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const noise = x => { const i = Math.floor(x); let f = x - i; f = f * f * (3 - 2 * f); return hash(i) * (1 - f) + hash(i + 1) * f; };
const swell = s => (noise(s * 1.2) * .5 + noise(s * 3.1 + 9) ** 1.6 * .5 + noise(s * 7 + 3) * .1) * (.5 + .62 * noise(s * .31 + 4));

// c: cloth, low light, light, edge, heart. swell: height of the swell. sound: whether the PC's sound shows.
const rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
const look = (sound, swell, ...c) => ({sound, swell, c: c.map(rgb)});
const LOOKS = {
  calm: look(0, .36, '#0C0E1C', '#16286B', '#2D5BE0', '#CFE2FF', '#4F86FF'),
  search: look(0, .62, '#0E0D1E', '#2A1F63', '#8E2B78', '#FFD9DD', '#E2476A'),
  play: look(1, 0, '#0F0C1C', '#5A1038', '#E32B2B', '#FFE3CF', '#FF5A3C'),
  still: look(1, 0, '#0E0D1A', '#2B1A4A', '#7A4A9A', '#E9DDF5', '#A97BC4'),
  cold: look(1, .10, '#101014', '#2A2B33', '#6D7078', '#C9CBD0', '#8A8D96'),
  full: look(0, .34, '#120D12', '#4A2410', '#C9741F', '#FFE9C2', '#F2A03A'),
};

const N = 256, OVER = .1;  // Points across the picture. The glass bends in a little from outside both edges.
const SHADER = `precision highp float;uniform vec2 R;uniform float T,A,E,B,K,G;uniform vec3 c0,c1,c2,c3,c4;uniform sampler2D H;
float h(float n){return fract(sin(n*127.1)*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=h(i.x+i.y*57.),b=h(i.x+1.+i.y*57.),c=h(i.x+i.y*57.+57.),d=h(i.x+i.y*57.+58.);return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float en(float x){vec4 t=texture2D(H,vec2((x+${OVER.toFixed(2)})/${(1 + 2 * OVER).toFixed(2)},.5));return (t.r*255.*256.+t.g*255.)/65535.*1.25;}
void main(){vec2 u=gl_FragCoord.xy/R;float k=u.x*K,i=floor(k),f=fract(k)-.5;
 float bend=asin(clamp(f*1.86,-1.,1.))/1.5708,x=(i+.5+bend*1.55)/K;  // Each rib bends what is behind it.
 float e=en(x);
 float y=u.y+(n2(vec2(x*7.+T*.6,u.y*3.-T*.2))-.5)*.10;
 float d=e*1.02+.045-y,depth=clamp(d/(e+.05),0.,1.);
 float core=smoothstep(-.05,.03,d)*(1.-depth*.80),edge=exp(-pow(abs(d-.012)*(d>.012?7.5:16.),2.)),glow=exp(-max(-d,0.)*6.5)*.42;
 float on=min(1.,e*9.);core*=.25+.75*on;glow*=on;
 vec3 c=mix(c0,c1,smoothstep(.0,.42,core+glow*.55));c=mix(c,c2,smoothstep(.30,.72,core));c=mix(c,c4,smoothstep(.66,.98,core)*.8);c=mix(c,c3,clamp(edge*(.35+1.1*e),0.,1.)*A*on);
 c*=1.+B*.55*smoothstep(.72,1.02,x);
 float past=E<1.?smoothstep(E-.004,E+.004,x):0.;vec3 g=vec3(dot(c,vec3(.3,.55,.15)));c=mix(c,mix(g,c0,.35)*.9+c0*.2,past*.86);  // Sound the phone has not played yet.
 float lens=1.-pow(abs(f)*2.,3.2)*.62,spec=exp(-pow((f+.27)*13.,2.))*.13+exp(-pow((f-.36)*20.,2.))*.05;
 c*=lens;c+=spec*(c*1.5+.10*(c1+.12))*(.4+.8*u.y);
 c*=smoothstep(0.,.20,u.y)*.55+.45;c+=(h(dot(gl_FragCoord.xy,vec2(12.98,78.2)))-.5)*G;gl_FragColor=vec4(c,1.);}`;

class Glass {
  constructor(canvas, sound, {rib = 23, ribs = 0, grain = .022, high = 1, forced2d = false} = {}) {
    Object.assign(this, {canvas, sound, rib, grain, high, fixed: ribs, look: LOOKS.calm, lag: 0, beat: 0, time: 13.4});
    this.shown = {c: LOOKS.calm.c.map(c => [...c]), swell: 0, sound: 0, edge: .4};
    this.line = new Float32Array(N);
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    if (!forced2d) this.start();
    if (!this.gl) this.flat = canvas.getContext('2d');
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.start(); });
    new ResizeObserver(() => this.fit()).observe(canvas); this.fit();
    this.seen = true; this.touch = {x: .5, a: 0, to: 0};
    new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; }, {rootMargin: '80px'}).observe(canvas);
    let last = 0;
    const tick = now => {
      requestAnimationFrame(tick);
      // Thirty pictures a second are enough here and spare the phone's battery.
      if (document.hidden || !this.seen || Glass.paused && last || now - last < (this.calm.matches ? 900 : 30)) return;
      const step = Math.min(.1, (now - last) / 1000); last = now; this.draw(step);
    };
    requestAnimationFrame(tick);
  }
  set(name) { this.look = LOOKS[name]; this.sound.hold(name === 'still'); }
  fit() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, dense = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    const W = this.flat ? Math.round(w) : Math.round(w * dense), H = this.flat ? 72 : Math.round(h * dense);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.ribs = this.fixed || Math.max(9, Math.round(w / this.rib)); this.draw(0);
  }
  start() {
    let gl; try { gl = this.canvas.getContext('webgl', {alpha: false, antialias: false}); } catch {}
    if (!gl) return;
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, SHADER]]) {
      const shader = gl.createShader(kind); gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
    }
    gl.linkProgram(program); gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.at = {}; for (const n of ['R', 'T', 'A', 'E', 'B', 'K', 'G', 'c0', 'c1', 'c2', 'c3', 'c4']) this.at[n] = gl.getUniformLocation(program, n);
    this.gl = gl;
  }
  draw(step) {
    if (this.lost || !this.ribs) return;
    const s = this.shown, L = this.look, f = this.calm.matches || !step ? 1 : 1 - Math.exp(-step * 4.5);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) s.c[i][j] += (L.c[i][j] - s.c[i][j]) * f;
    s.swell += (L.swell - s.swell) * f; s.sound += (L.sound - s.sound) * f;
    s.edge += ((L.sound ? 1 : L.swell * 1.05) - s.edge) * f;
    if (this.touch) { this.touch.a += (this.touch.to - this.touch.a) * Math.min(1, step * 7); this.touch.to *= Math.exp(-step * 2.4); }
    if (!this.calm.matches) this.time += step * (L === LOOKS.search ? .5 : .14);
    // A third of a second back, so that the newest readings have always arrived.
    const now = this.sound.now() - .35;
    const search = L === LOOKS.search ? (this.time * 1.2) % 1.6 - .2 : null;
    for (let i = 0; i < N; i++) {
      const x = i / (N - 1) * (1 + 2 * OVER) - OVER;
      let e = 0;
      if (s.swell > .002) { let w = swell(x * 4.2 + this.time) * s.swell * this.high; if (search !== null) w *= .35 + .9 * Math.exp(-(((x - search) * 3.2) ** 2)); e += w; }
      if (s.sound > .002) e = Math.max(e, this.sound.height(now - (1 - Math.min(1, x)) * SECONDS) * s.sound * .70);
      const t = this.touch; if (t && t.a > .003) e += t.a * Math.exp(-(((x - t.x) * 11) ** 2)) * (.86 + .14 * Math.sin(this.time * 40 + x * 60));
      this.line[i] = Math.min(1.2, e);
    }
    const past = this.lag > 0 ? 1 - Math.min(.92, this.lag / SECONDS) : 2;
    if (this.flat) return this.paint(past);
    const {gl, at} = this, c = this.canvas;
    gl.viewport(0, 0, c.width, c.height);
    // Heights take two bytes, which WebGL can't blend, so the line is sent finely enough to need no blending.
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, WIDE, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, widen(this.line));
    gl.uniform2f(at.R, c.width, c.height); gl.uniform1f(at.T, this.time); gl.uniform1f(at.A, s.edge); gl.uniform1f(at.E, past);
    gl.uniform1f(at.B, this.calm.matches ? 0 : this.beat); gl.uniform1f(at.K, this.ribs); gl.uniform1f(at.G, this.grain);
    s.c.forEach((v, i) => gl.uniform3fv(at['c' + i], v));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // The same picture without WebGL: every column computed here, 72 rows high, stretched by the browser.
  paint(past) {
    const W = this.canvas.width, H = this.canvas.height, picture = this.flat.createImageData(W, H), out = picture.data, {c, edge: A} = this.shown;
    const smooth = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
    for (let px = 0; px < W; px++) {
      const k = (px + .5) / W * this.ribs, i = Math.floor(k), f = k - i - .5;
      const x = (i + .5 + Math.asin(Math.min(1, Math.max(-1, f * 1.86))) / 1.5708 * 1.55) / this.ribs;
      const p = Math.min(N - 1, Math.max(0, (x + OVER) / (1 + 2 * OVER) * (N - 1))), q = Math.floor(p);
      const e = this.line[q] + (this.line[Math.min(N - 1, q + 1)] - this.line[q]) * (p - q), on = Math.min(1, e * 9);
      const lens = 1 - (Math.abs(f) * 2) ** 3.2 * .62, spec = Math.exp(-(((f + .27) * 13) ** 2)) * .13 + Math.exp(-(((f - .36) * 20) ** 2)) * .05;
      const late = past < 1 && x > past, beat = 1 + this.beat * .55 * smooth(.72, 1.02, x);
      for (let py = 0; py < H; py++) {
        const uy = 1 - (py + .5) / H, d = e * 1.02 + .045 - uy, depth = Math.min(1, Math.max(0, d / (e + .05)));
        const core = smooth(-.05, .03, d) * (1 - depth * .8) * (.25 + .75 * on), rim = Math.exp(-((Math.abs(d - .012) * (d > .012 ? 7.5 : 16)) ** 2));
        const glow = Math.exp(-Math.max(-d, 0) * 6.5) * .42 * on, m1 = smooth(0, .42, core + glow * .55), m2 = smooth(.3, .72, core), m4 = smooth(.66, .98, core) * .8;
        const m3 = Math.min(1, rim * (.35 + 1.1 * e)) * A * on, floor = smooth(0, .2, uy) * .55 + .45, at = (py * W + px) * 4, v = [0, 0, 0];
        for (let j = 0; j < 3; j++) { let a = c[0][j]; a += (c[1][j] - a) * m1; a += (c[2][j] - a) * m2; a += (c[4][j] - a) * m4; a += (c[3][j] - a) * m3; v[j] = a * beat; }
        const grey = v[0] * .3 + v[1] * .55 + v[2] * .15;
        for (let j = 0; j < 3; j++) {
          let a = v[j]; if (late) a += ((grey * .65 + c[0][j] * .35) * .9 + c[0][j] * .2 - a) * .86;
          a = a * lens; a += spec * (a * 1.5 + .1 * (c[1][j] + .12)) * (.4 + .8 * uy); out[at + j] = a * floor * 255;
        }
        out[at + 3] = 255;
      }
    }
    this.flat.putImageData(picture, 0, 0);
  }
}
const WIDE = 2048, wide = new Uint8Array(WIDE * 4);
function widen(line) {
  for (let i = 0; i < WIDE; i++) {
    const p = i / (WIDE - 1) * (N - 1), q = Math.floor(p), v = Math.round((line[q] + (line[Math.min(N - 1, q + 1)] - line[q]) * (p - q)) / 1.25 * 65535);
    wide[i * 4] = v >> 8; wide[i * 4 + 1] = v & 255; wide[i * 4 + 3] = 255;
  }
  return wide;
}
window.PcSound = PcSound; window.Glass = Glass; window.loudness = loudness;
})();

// A 3D-s kép kirajzolása WebGL-lel. Sorrend: talaj, ködrétegek, felálló elemek.
import { clamp, egyseg } from './matek.js';
import { arnyalok } from './arnyalok.js';
import { api } from './api.js';

export const S = 100;                 // 100 térképpont = 1 egység a térben
const DOMB = .62, RETEG = 7;          // a dombok magassága, a ködrétegek száma

const kepet = async ut => createImageBitmap(await api.fajl(ut), { premultiplyAlpha: 'none' });

// Csempézhető felhőzaj: több, egyre finomabb véletlenrács összege
function zajkep() {
  let mag = 7; const vel = () => (mag = mag * 16807 % 2147483647) / 2147483647;   // rögzített véletlen: minden indításkor ugyanaz a köd
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'), d = x.createImageData(N, N), v = new Float32Array(N * N), sima = t => t * t * (3 - 2 * t);
  let ero = 1;
  for (let g = 4; g <= 64; g *= 2) {
    const r = Float32Array.from({ length: g * g }, vel), R = (m, n) => r[(n % g) * g + m % g];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = i / N * g, w = j / N * g, a = u | 0, b = w | 0, p = sima(u - a), q = sima(w - b);
      v[j * N + i] += ero * ((R(a, b) * (1 - p) + R(a + 1, b) * p) * (1 - q) + (R(a, b + 1) * (1 - p) + R(a + 1, b + 1) * p) * q);
    }
    ero *= .52;
  }
  const atlag = v.reduce((a, b) => a + b) / v.length, szoras = Math.sqrt(v.reduce((a, b) => a + (b - atlag) ** 2, 0) / v.length);
  for (let i = 0; i < N * N; i++) { const t = clamp((v[i] - atlag) / szoras * .19 + .5, 0, 1) * 255; d.data.set([t, t, t, 255], i * 4); }
  x.putImageData(d, 0, 0); return c;
}

export class Megjelenito {
  constructor(vaszon, adat, kodterkep, nyugodt) {
    const gl = this.gl = vaszon.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' });
    if (!gl || !gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)) throw Error('Ez a böngésző nem tud 3D-t rajzolni.');
    Object.assign(this, { vaszon, adat, kodterkep, nyugodt, W: adat.szelesseg, H: adat.magassag });
    this.dombor = 1; this.kod = 1; this.pontossag = Math.min(devicePixelRatio || 1, 1.5);
    this.meretez(); addEventListener('resize', () => this.meretez());
  }

  meretez() { this.vaszon.width = innerWidth * this.pontossag; this.vaszon.height = innerHeight * this.pontossag; }

  async betolt() {
    const gl = this.gl, [felszin, magas, elemek] = await Promise.all(['kepek/felszin.jpg', 'kepek/magassag.png', 'kepek/elemek.png'].map(kepet));
    const legnagyobb = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.#textura(0, felszin.width > legnagyobb ? this.#kicsinyit(felszin, legnagyobb) : felszin);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    this.#textura(1, magas); this.#textura(3, zajkep(), true); this.#textura(4, this.kodterkep.kep);
    this.#textura(2, this.#kicsinyit(elemek, elemek.width), true);
    // a magasságot a processzor is kiolvassa, hogy tudja, hol áll egy elem
    const c = this.#kicsinyit(magas, magas.width); this.mag = { w: c.width, h: c.height, d: c.getContext('2d').getImageData(0, 0, c.width, c.height).data };
    const a = arnyalok(this.W, this.H, S); this.P = {}; for (const n in a) this.P[n] = this.#program(a[n]);
    this.#racs(); this.#elemek();
    gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(.290, .337, .325, 1);
  }

  // a talaj magassága a térkép egy pontján
  magassag(x, y) { const { w, h, d } = this.mag; return d[(clamp(y / this.H * h | 0, 0, h - 1) * w + clamp(x / this.W * w | 0, 0, w - 1)) * 4] / 255 * DOMB * this.dombor; }
  get kodMost() { return this.kod * (1 - this.kodterkep.felfedve); }   // DM módban nullára csökken
  get allas() { return .35 + .65 * Math.min(this.dombor, 1.3); }

  rajzol(kamera, ido, dt) {
    const gl = this.gl;
    if (this.kodterkep.leptet(dt)) { gl.activeTexture(gl.TEXTURE4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.kodterkep.kep); }
    gl.viewport(0, 0, this.vaszon.width, this.vaszon.height); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // 1. talaj
    gl.disable(gl.BLEND); this.#hasznal(this.P.talaj, kamera, ido); this.#jellemzo(this.P.talaj, this.racsPont, { p: 2 });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.racsIndex); gl.drawElements(gl.TRIANGLES, this.racsDb, gl.UNSIGNED_SHORT, 0);
    // 2. köd: több, egymás fölé tett áttetsző lap
    gl.enable(gl.BLEND);
    if (this.kodMost > .01) {
      const p = this.P.kod; gl.depthMask(false); this.#hasznal(p, kamera, ido); this.#jellemzo(p, this.lap, { p: 2 });
      for (let i = 0; i < RETEG; i++) { gl.uniform1f(p.u.k, i / (RETEG - 1)); gl.uniform1f(p.u.y, .10 + i * .115); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      gl.depthMask(true);
    }
    // 3. felálló elemek, hátulról előre
    this.#elemFrissit(kamera, ido); this.#hasznal(this.P.elem, kamera, ido); this.#jellemzo(this.P.elem, this.elemPont, { p: 3, t: 2, g: 3 });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.elemIndex); gl.drawElements(gl.TRIANGLES, this.elemLista.length * 6, gl.UNSIGNED_SHORT, 0);
  }

  // ---------- belső segédek ----------
  #kicsinyit(kep, szel) { const c = document.createElement('canvas'); c.width = szel; c.height = Math.round(kep.height * szel / kep.width); c.getContext('2d', { willReadFrequently: true }).drawImage(kep, 0, 0, c.width, c.height); return c; }

  #textura(hely, kep, ismetel = false) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + hely); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, kep);
    if (ismetel) gl.generateMipmap(gl.TEXTURE_2D);    // kicsinyített változatok, ettől nem vibrál messziről
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, ismetel ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const t of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, t, ismetel ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  }

  #program({ csucs, szin }) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, 'precision highp float;' + csucs], [gl.FRAGMENT_SHADER, szin]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  }

  #hasznal({ p, u }, kamera, ido) {
    const gl = this.gl; gl.useProgram(p); gl.uniformMatrix4fv(u.M, false, kamera.matrix);
    for (const [n, i] of [['felszin', 0], ['magassag', 1], ['elemek', 2], ['zaj', 3], ['kodterkep', 4]]) gl.uniform1i(u[n], i);
    gl.uniform1f(u.dombor, this.dombor * DOMB); gl.uniform1f(u.kod, this.kodMost); gl.uniform1f(u.ido, ido);
  }

  #jellemzo({ p }, tar, reszek) {
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, tar); for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i);
    const lepes = Object.values(reszek).reduce((a, b) => a + b) * 4; let o = 0;
    for (const n in reszek) { const h = gl.getAttribLocation(p, n); gl.enableVertexAttribArray(h); gl.vertexAttribPointer(h, reszek[n], gl.FLOAT, false, lepes, o); o += reszek[n] * 4; }
  }

  #tar(tipus, adat) { const b = this.gl.createBuffer(); this.gl.bindBuffer(tipus, b); this.gl.bufferData(tipus, adat, this.gl.STATIC_DRAW); return b; }

  #racs() {   // a talaj hálója: 340 x 182 négyzet, mindegyik két háromszög
    const gl = this.gl, X = 340, Y = 182, v = [], ix = [];
    for (let j = 0; j <= Y; j++) for (let i = 0; i <= X; i++) v.push(i / X, j / Y);
    for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const a = j * (X + 1) + i, b = a + X + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    this.racsPont = this.#tar(gl.ARRAY_BUFFER, new Float32Array(v)); this.racsIndex = this.#tar(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix)); this.racsDb = ix.length;
    this.lap = this.#tar(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
  }

  #elemek() {
    const gl = this.gl, { rajzok, elemek } = this.adat;
    this.elemLista = elemek.map(([nev, x, y, k]) => ({ x, y, k, ...rajzok[nev], uszik: /^k\d|hajo/.test(nev), wx: (x - this.W / 2) / S, wz: (y - this.H / 2) / S }));
    this.elemAdat = new Float32Array(this.elemLista.length * 32); this.elemPont = gl.createBuffer();
    const ix = new Uint16Array(this.elemLista.length * 6); for (let i = 0; i < this.elemLista.length; i++) { const a = i * 4; ix.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], i * 6); }
    this.elemIndex = this.#tar(gl.ELEMENT_ARRAY_BUFFER, ix);
  }

  #elemFrissit(kamera, ido) {   // minden elem a kamera felé fordul, ezért képkockánként újraszámoljuk
    const { jobbra: J, fel: F } = kamera, dol = .38, U = egyseg([F[0] * dol, 1 - dol + F[1] * dol, F[2] * dol]), s = Math.sin(kamera.most.fordul), c = Math.cos(kamera.most.fordul);
    for (const e of this.elemLista) e.q = e.wx * s + e.wz * c;
    this.elemLista.sort((a, b) => a.q - b.q);
    const d = this.elemAdat, all = this.allas; let o = 0;
    for (const e of this.elemLista) {
      const w = e.w * e.k / S / 2, h = e.h * e.k / S * all, y = this.magassag(e.x, e.y - 3) - .05 + (e.uszik ? Math.sin(ido * 1.1 + e.x * .05) * .025 - .01 : 0);
      for (let i = 0; i < 4; i++) {
        const a = i % 2 ? 1 : -1, b = i > 1 ? 1 : 0;
        d[o++] = e.wx + J[0] * w * a + U[0] * h * b; d[o++] = y + U[1] * h * b; d[o++] = e.wz + J[2] * w * a + U[2] * h * b;
        d[o++] = a < 0 ? e.u[0] : e.u[2]; d[o++] = b ? e.u[1] : e.u[3];
        d[o++] = e.x / this.W; d[o++] = e.y / this.H; d[o++] = b;
      }
    }
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.elemPont); this.gl.bufferData(this.gl.ARRAY_BUFFER, d, this.gl.DYNAMIC_DRAW);
  }
}

// A kamera és az irányítás: egér, ujjak, billentyűk.
// A "cel" az, ahová tartunk, a "most" pedig lágyan utoléri. Ettől sima a mozgás.
import { clamp, kivon, skalar, kereszt, egyseg, szoroz } from './matek.js';

export class Kamera {
  constructor(vaszon, W, H, kezdo, nyugodt) {
    Object.assign(this, { vaszon, W, H, kezdo, nyugodt });
    this.cel = kezdo();
    this.most = nyugodt ? { ...this.cel } : { ...this.cel, d: this.cel.d * 1.3, dol: 1.2 };
    this.#esemenyek();
  }

  hatarol() {
    const c = this.cel;
    c.fordul = clamp(c.fordul, -1.1, 1.1);           // jobbra-balra ennyit fordulhat
    c.dol = clamp(c.dol, 0.42, 1.35);                // 0 = vízszintes, 1.57 = felülnézet
    c.d = clamp(c.d, 2.6, 18);                       // távolság
    c.x = clamp(c.x, -this.W / 2 + .8, this.W / 2 - .8);
    c.z = clamp(c.z, -this.H / 2 + .6, this.H / 2 - .6);
  }

  alaphelyzet() { Object.assign(this.cel, this.kezdo()); }
  odarepul(x, z) { Object.assign(this.cel, { x, z, d: Math.min(this.cel.d, 5), dol: .62 }); this.hatarol(); }

  tol(dx, dy) {
    const k = this.most.d * .72 / innerHeight, s = Math.sin(this.most.fordul), c = Math.cos(this.most.fordul);
    const e = dy / Math.max(.55, Math.sin(this.most.dol));
    this.cel.x -= (dx * c + e * s) * k;
    this.cel.z -= (-dx * s + e * c) * k;
  }

  // Minden képkockánál lefut: kiszámolja, honnan és merre nézünk.
  leptet(dt) {
    const e = this.nyugodt ? 1 : 1 - Math.exp(-dt * 5), m = this.most;
    for (const k in this.cel) m[k] += (this.cel[k] - m[k]) * e;
    const cp = Math.cos(m.dol), t = [m.x, .15, m.z];
    const szem = [t[0] + Math.sin(m.fordul) * cp * m.d, t[1] + Math.sin(m.dol) * m.d, t[2] + Math.cos(m.fordul) * cp * m.d];
    const f = egyseg(kivon(szem, t)), j = egyseg(kereszt([0, 1, 0], f)), u = kereszt(f, j);
    Object.assign(this, { szem, jobbra: j, fel: u, hatra: f });
    const nezet = new Float32Array([j[0], u[0], f[0], 0, j[1], u[1], f[1], 0, j[2], u[2], f[2], 0, -skalar(j, szem), -skalar(u, szem), -skalar(f, szem), 1]);
    const n = .4, r = 60, s = this.nagyitas = 1 / Math.tan(.36), a = innerWidth / innerHeight;
    this.matrix = szoroz(new Float32Array([s / a, 0, 0, 0, 0, s, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]), nezet);
  }

  // Térbeli pontból képernyőpont (a feliratokhoz)
  kepernyore(x, y, z) {
    const M = this.matrix, w = M[3] * x + M[7] * y + M[11] * z + M[15];
    return [((M[0] * x + M[4] * y + M[8] * z + M[12]) / w * .5 + .5) * innerWidth, (.5 - (M[1] * x + M[5] * y + M[9] * z + M[13]) / w * .5) * innerHeight, w];
  }

  // Képernyőpontból a talaj egy pontja (koordinátához, gombostűhöz)
  talajra(px, py, magassag) {
    const a = (px / innerWidth * 2 - 1) * innerWidth / innerHeight / this.nagyitas, b = (1 - py / innerHeight * 2) / this.nagyitas;
    const i = [0, 1, 2].map(k => this.jobbra[k] * a + this.fel[k] * b - this.hatra[k]);
    if (i[1] >= -.01) return null;
    // a sugár mentén lépkedünk, amíg a felszín alá nem érünk
    for (let t = 1; t < 60; t += .03) {
      const x = this.szem[0] + i[0] * t, z = this.szem[2] + i[2] * t;
      if (this.szem[1] + i[1] * t <= magassag(x, z)) return [x, z];
    }
    return null;
  }

  #esemenyek() {
    const v = this.vaszon, ujjak = new Map(); let mod = 'tol', elozo, ut = 0;
    const kozep = () => { const [a, b] = [...ujjak.values()]; return { y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), r: Math.atan2(b.y - a.y, b.x - a.x) }; };
    v.oncontextmenu = e => e.preventDefault();
    v.onpointerdown = e => {
      v.setPointerCapture(e.pointerId); ujjak.set(e.pointerId, { x: e.clientX, y: e.clientY }); ut = 0;
      mod = e.button === 2 || e.ctrlKey || e.shiftKey ? 'forgat' : 'tol';
      if (ujjak.size === 2) elozo = kozep();
      v.classList.add('fog');
    };
    v.onpointermove = e => {
      const p = ujjak.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; ut += Math.abs(dx) + Math.abs(dy);
      if (ujjak.size === 2) {                         // két ujj: nagyítás, forgatás, döntés
        const m = kozep(); let r = m.r - elozo.r;
        if (r > Math.PI) r -= 2 * Math.PI; if (r < -Math.PI) r += 2 * Math.PI;
        this.cel.d *= elozo.d / Math.max(m.d, 1); this.cel.fordul += r; this.cel.dol += (m.y - elozo.y) * .005; elozo = m;
      } else if (mod === 'forgat') { this.cel.fordul -= dx * .006; this.cel.dol += dy * .005; }
      else this.tol(dx, dy);
      this.hatarol();
    };
    const vege = e => {
      if (e.type === 'pointerup' && ujjak.size === 1 && ut < 6) this.koppintas?.(e.clientX, e.clientY);
      ujjak.delete(e.pointerId); mod = 'tol'; if (!ujjak.size) v.classList.remove('fog');
    };
    v.onpointerup = v.onpointercancel = vege;
    v.addEventListener('wheel', e => { e.preventDefault(); this.cel.d *= Math.exp(clamp(e.deltaY, -120, 120) * .0014); this.hatarol(); }, { passive: false });
    v.addEventListener('keydown', e => {
      const m = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
      if (m) { e.preventDefault(); this.tol(...m); this.hatarol(); }
    });
  }
}

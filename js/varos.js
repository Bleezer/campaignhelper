// Várostérkép: nagyítható kép, fölötte feliratok és gombostűk.
import { clamp } from './matek.js';
import { $, uj } from './elem.js';
import { Feliratok } from './feliratok.js';
import { kepCim } from './api.js';

export class Varos {
  // koppintas(x, y): térképpont. kattintas(h): egy helyre kattintottak. rajzolas(): elmozdult a kép.
  constructor(varosok, { koppintas, kattintas, rajzolas, zaraskor }) {
    Object.assign(this, { varosok, kattintas, rajzolas, zaraskor });
    const v = $('varos'), ujjak = new Map(); let d0 = 0, ut = 0; this.l = $('varos-lap');
    $('varos-be').onclick = () => this.bezar();
    addEventListener('keydown', e => e.key === 'Escape' && this.adat && !document.body.classList.contains('szur') && this.bezar());
    addEventListener('resize', () => this.adat && this.igazit());
    v.addEventListener('wheel', e => { e.preventDefault(); this.nagyit(Math.exp(-clamp(e.deltaY, -120, 120) * .0016), e.clientX, e.clientY); }, { passive: false });
    v.onpointerdown = e => { if (e.target.closest('button')) return; v.setPointerCapture(e.pointerId); ujjak.set(e.pointerId, [e.clientX, e.clientY]); if (ujjak.size === 1) ut = 0; else ut = 99; d0 = 0; };
    v.onpointermove = e => {
      const p = ujjak.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; ujjak.set(e.pointerId, [e.clientX, e.clientY]); ut += Math.abs(dx) + Math.abs(dy);
      if (ujjak.size === 2) { const [a, b] = [...ujjak.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0) this.nagyit(d / d0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); d0 = d; }
      else { this.x += dx; this.y += dy; this.rajzol(); }
    };
    v.onpointerup = v.onpointercancel = e => { if (ujjak.delete(e.pointerId) && ut < 6 && e.type === 'pointerup') koppintas((e.clientX - this.x) / this.s, (e.clientY - this.y) / this.s); d0 = 0; };
  }

  nyit(id, dm) {
    const a = this.varosok[id]; if (!a) return; this.adat = a; this.id = id;
    $('varos-cim').textContent = a.nev; $('varos').hidden = false; document.body.classList.add('varosban'); $('varos-be').focus();
    Object.assign(this.l.style, { width: a.szelesseg + 'px', height: a.magassag + 'px' });
    const kep = uj('img', '', { alt: a.nev + ' térképe', draggable: false }); this.l.replaceChildren(kep); kepCim(a.kep).then(c => kep.src = c, () => kep.alt = 'A várostérkép nem töltődött be.');
    for (const f of $('varos-feliratok').querySelectorAll('.f')) f.remove();
    this.feliratok = new Feliratok($('varos-feliratok'), a.helyek, this.kattintas, true); this.feliratok.dm = dm;
    this.igazit(); document.fonts?.ready.then(() => { for (const h of a.helyek) h.sz = 0; if (this.adat) this.rajzol(); });
  }
  bezar() { $('varos').hidden = true; document.body.classList.remove('varosban'); this.adat = null; this.zaraskor?.(); }

  igazit() {
    const a = this.adat, sx = innerWidth / a.szelesseg, sy = innerHeight / a.magassag; this.legkisebb = Math.min(sx, sy); this.s = Math.max(sx, sy);
    this.x = (innerWidth - a.szelesseg * this.s) / 2; this.y = innerHeight - a.magassag * this.s; this.rajzol();
  }
  nagyit(k, cx = innerWidth / 2, cy = innerHeight / 2) { const s = clamp(this.s * k, this.legkisebb, 3); this.x = cx - (cx - this.x) * s / this.s; this.y = cy - (cy - this.y) * s / this.s; this.s = s; this.rajzol(); }

  kozep(h) { this.s = clamp(Math.max(this.s, .9), this.legkisebb, 3); this.x = innerWidth * (innerWidth > 760 ? .38 : .5) - h.x * this.s; this.y = innerHeight * (innerWidth > 760 ? .5 : .28) - h.y * this.s; this.rajzol(); }

  rajzol() {
    const a = this.adat, tart = (p, kepernyo, kep) => kep <= kepernyo ? (kepernyo - kep) / 2 : clamp(p, kepernyo - kep, 0);
    this.x = tart(this.x, innerWidth, a.szelesseg * this.s); this.y = tart(this.y, innerHeight, a.magassag * this.s);
    this.l.style.transform = `translate(${this.x}px,${this.y}px) scale(${this.s})`;
    this.feliratok.elhelyez(h => this.pont(h)); this.rajzolas?.();
  }
  pont(h) { return [this.x + h.x * this.s, this.y + h.y * this.s, 1]; }
}

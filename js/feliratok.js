// Feliratok egy térkép fölött. A domaintérkép és a várostérkép is ezt használja.
import { $, uj } from './elem.js';
const ALLAPOT = { jartunk: 'Jártunk itt', hallottunk: 'Hallottunk róla', ismeretlen: 'Ismeretlen vidék' };

export class Feliratok {
  constructor(doboz, helyek, kattintas, pottyos = false) {
    Object.assign(this, { helyek, nyitott: null, dm: false });
    for (const h of helyek) {
      const b = h.gomb = uj('button', '', { onclick: () => kattintas(h) }), sugo = $('sugo');
      if (pottyos && !h.terulet) b.append(uj('i')); b.append(uj('span', h.nev)); b.setAttribute('aria-label', h.nev);
      b.onpointerenter = e => { if (e.pointerType !== 'mouse') return; sugo.replaceChildren(uj('b', h.nev), h.allapot ? ALLAPOT[h.allapot] : 'Kattints a részletekért.'); sugo.hidden = false; hova(e); };
      const hova = b.onpointermove = e => { sugo.style.left = Math.min(e.clientX + 16, innerWidth - 250) + 'px'; sugo.style.top = Math.min(e.clientY + 18, innerHeight - 80) + 'px'; };
      b.onpointerleave = () => sugo.hidden = true;
      h.pottyos = pottyos && !h.terulet; doboz.append(b); this.frissit(h);
    }
  }

  frissit(h) { h.gomb.className = ['f', h.allapot || '', h.nagy && 'nagy', h.terulet && 'terulet', h.pottyos && 'potty', h.vanJegyzet && 'jegyzetes', h.vanIras && 'irasos', h.vanUj && 'friss', this.nyitott === h && 'nyitott'].filter(Boolean).join(' '); }
  jelol(jegyzet, iras, ujdonsag) { for (const h of this.helyek) { h.vanJegyzet = jegyzet(h); h.vanIras = iras(h); h.vanUj = ujdonsag(h); this.frissit(h); } }
  kijelol(h) { const r = this.nyitott; this.nyitott = h; if (r) this.frissit(r); if (h) this.frissit(h); }

  // A pont(h) megmondja, hol van a hely a képernyőn. Ha két név fedné egymást, a kevésbé fontos eltűnik.
  elhelyez(pont) {
    const rang = h => (h === this.nyitott ? 16 : 0) + ({ jartunk: 8, hallottunk: 4 }[h.allapot] || 0) + (h.nagy ? 2 : 0) + (h.terulet ? 0 : 1), foglalt = [];
    this.sor = [...this.helyek].sort((a, b) => rang(b) - rang(a));
    // a pöttyöket se takarja el egy másik hely neve
    const pottyok = this.sor.filter(h => h.pottyos).map(h => [h, ...pont(h)]);
    for (const h of this.sor) {
      const s = h.gomb.style;
      const [x, y, w] = pont(h), fel = (h.sz ||= h.gomb.lastChild.offsetWidth) / 2;
      const szabad = ny => !foglalt.some(f => Math.abs(f[0] - x) < f[2] + fel + 6 && Math.abs(f[1] - ny) < 22)
        && !pottyok.some(p => p[0] !== h && Math.abs(p[1] - x) < fel + 14 && Math.abs(p[2] - ny) < 24);
      const helye = w > 0 ? (h.pottyos ? [y + 20, y - 20] : [y]).find(szabad) : undefined, elfer = helye !== undefined;   // a pötty alá, vagy ha ott nem fér el, fölé
      if (elfer) foglalt.push([x, helye, fel]);
      s.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) ` + (h.pottyos ? 'translate(-50%,-50%)' : 'translate(-50%,-70%)');
      if (h.pottyos) { h.gomb.classList.toggle('szuk', !elfer); h.gomb.classList.toggle('felul', helye < y); }             // a városban a pötty akkor is marad
      else { s.opacity = elfer ? '' : 0; s.pointerEvents = elfer ? '' : 'none'; }
    }
  }
}

// Gombostűk: bárki leszúrhat egyet, saját (privát) vagy közös (publikus) jegyzettel.
import { $, uj } from './elem.js';
import { tarolo } from './tarolo.js';

export class Gombostuk {
  constructor(kartya) { this.kartya = kartya; this.lista = []; this.leszuras = false; $('tu').onclick = () => this.mod(!this.leszuras); addEventListener('keydown', e => e.key === 'Escape' && this.mod(false)); }

  async betolt() { for (const t of await tarolo.mind()) this.#kirak(t); }

  mod(be) { this.leszuras = be; $('tu').setAttribute('aria-pressed', be); $('tipp').hidden = !be; document.body.classList.toggle('szur', be); }

  // terkep: 'domain' vagy egy város azonosítója. Igazat ad, ha a koppintás gombostű lett.
  koppintas(terkep, x, y) {
    if (!this.leszuras) return false;
    this.mod(false); this.#urlap({ id: crypto.randomUUID?.() || String(Date.now()), terkep, x: Math.round(x), y: Math.round(y), cim: '', szoveg: '', lathato: 'privat' }, true); return true;
  }

  #kirak(t) {
    this.lista.find(r => r.t.id === t.id)?.gomb.remove(); this.lista = this.lista.filter(r => r.t.id !== t.id);
    const b = uj('button', '', { className: 'tu ' + t.lathato, title: t.cim, onclick: () => this.#mutat(t) });
    b.setAttribute('aria-label', 'Gombostű: ' + t.cim); $(t.terkep === 'domain' ? 'feliratok' : 'varos-feliratok').append(b); this.lista.push({ t, gomb: b });
  }

  #mutat(t) {
    this.kartya.mutat(t.cim, [uj('p', t.lathato === 'privat' ? 'Privát gombostű' : 'Közös gombostű', { className: 'allapot' }), t.szoveg && uj('p', t.szoveg),
      uj('button', 'Szerkesztés', { className: 'mellek', onclick: () => this.#urlap(t, false) })]);
  }

  #urlap(t, friss) {
    const f = uj('form', '', { className: 'urlap' }), cim = uj('input', '', { id: 'tu-cim', required: true, maxLength: 80, value: t.cim, autocomplete: 'off' }), sz = uj('textarea', '', { id: 'tu-szoveg', rows: 4, maxLength: 4000, value: t.szoveg });
    const mezo = (nev, m) => { const l = uj('label', nev); l.append(m); return l; };
    const valaszt = (ertek, nev) => { const l = uj('label', '', { className: 'radio' }); l.append(uj('input', '', { type: 'radio', name: 'lathato', id: 'tu-' + ertek, value: ertek, checked: t.lathato === ertek }), uj('span', nev)); return l; };
    const hiba = uj('p', '', { className: 'ures', hidden: true });
    f.append(mezo('Cím', cim), mezo('Jegyzet', sz), valaszt('privat', 'Privát, csak én látom'), valaszt('kozos', 'Közös, a csapat is látja'), uj('button', 'Mentés', { className: 'fo' }));
    if (!friss) f.append(uj('button', 'Gombostű törlése', { type: 'button', className: 'mellek', onclick: e => this.#torles(t, e.target) }));
    f.append(hiba);
    f.onsubmit = async e => {
      e.preventDefault(); if (!cim.value.trim()) return cim.focus();
      const u = { ...t, cim: cim.value.trim(), szoveg: sz.value.trim(), lathato: f.elements.lathato.value };
      const tartos = await tarolo.ment(u); this.#kirak(u); this.valtozott?.(); this.#mutat(u);
      if (!tartos) $('kartya-tartalom').append(uj('p', 'Ez a böngésző nem engedi a mentést, a gombostű az oldal bezárásáig marad meg.', { className: 'ures' }));
    };
    this.kartya.mutat(friss ? 'Új gombostű' : 'Gombostű szerkesztése', [f]); cim.focus();
  }

  async #torles(t, gomb) {                                   // két koppintás kell hozzá
    if (!gomb.dataset.biztos) { gomb.dataset.biztos = 1; gomb.textContent = 'Biztosan törlöd?'; return; }
    await tarolo.torol(t.id); this.lista.find(r => r.t.id === t.id)?.gomb.remove(); this.lista = this.lista.filter(r => r.t.id !== t.id); this.kartya.bezar();
  }

  elhelyez(terkep, pont) {
    for (const { t, gomb } of this.lista) {
      const itt = t.terkep === terkep; gomb.hidden = !itt; if (!itt) continue;
      const [x, y, w] = pont(t); gomb.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; gomb.style.visibility = w > 0 ? '' : 'hidden';
    }
  }
}

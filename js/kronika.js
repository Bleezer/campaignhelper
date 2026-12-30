// Krónika: a csapat írásai, a világ leírásai, a személyek, a céhek, az újság és a hírnév egy helyen.
import { $, uj } from './elem.js';
import { bekezdesek, galeria, nagyithato } from './szoveg.js';
import { irhato, szerkesztoGomb } from './szerkeszto.js';

export class Kronika {
  // ugras(hely, varosId): a térképre visz
  constructor({ cikkek, szemelyek, helyek }, irasok, jegyzetek, ugras, valtozott) {
    Object.assign(this, { cikkek, szemelyek, irasok, jegyzetek, ugras, valtozott, dm: false });
    this.mind = helyek; this.#osszeallit();   // [[hely, városId|null]]
    irasok.nyit = l => { this.#lap(l); if (!$('kronika').open) $('kronika').showModal(); }; irasok.jelez = () => { this.#menu(); this.jelez(); };
    $('kronika-gomb').onclick = () => this.nyit(); $('kronika-be').onclick = () => this.bezar(); $('kronika-vissza').onclick = () => this.#szabad() && this.#lista();
    $('kronika').addEventListener('close', () => $('kronika-gomb').focus());
    $('kronika').addEventListener('cancel', e => { if (this.irnak) e.preventDefault(); });   // félbehagyott űrlapot az Esc nem dob el
    $('kronika').addEventListener('keydown', e => e.stopPropagation());
  }
  get irnak() { return $('kronika').open && !!$('kronika-lap').querySelector('form'); }
  jelez() { $('kronika-gomb').classList.toggle('vanuj', this.irasok.vanUj()); }
  // Félbehagyott írást elsőre nem enged eldobni
  #szabad() { return $('kronika-lap').querySelector('form')?.elengedi?.() ?? true; }
  frissit() { this.#osszeallit(); this.jelez(); if (!$('kronika').open || !this.most) return; const c = $('kronika-lap'), y = c.scrollTop, o = $('kronika').classList.contains('olvas'); this.#lap(this.most.rajzol ? this.most : this.lapok.find(l => l.id === this.most.id) ?? this.lapok[0]); c.scrollTop = y; $('kronika').classList.toggle('olvas', o); }

  // A lapok a helyekből, az NPC-kből és a cikkekből állnak össze. A tabla és a sor mondja meg, mit szerkeszt a DM.
  #osszeallit() {
    const npc = (n, h, v) => ({ id: n.id, csoport: 'Személyek', cim: n.nev, kep: n.kep, kepek: n.kepek, szoveg: n.leiras, hely: h, varos: v, tabla_: 'npc', sor_: n, cel: { npc_id: n.id } });
    this.lapok = this.cikkek.map(c => ({ ...c, tabla_: c.tabla || c.nagy ? null : 'cikk', sor_: c }));
    for (const [h, v] of this.mind) if (h.ceh) this.lapok.push({ id: 'ceh-' + h.id, csoport: 'Céhek', cim: h.nev, kep: h.kep, kepek: h.kepek, szoveg: h.leiras, npck: h.npck, hely: h, varos: v, tabla_: 'hely', sor_: h, cel: { hely_id: h.id } });
    for (const [h, v] of this.mind) for (const n of h.npck) this.lapok.push(npc(n, h, v));
    for (const n of this.szemelyek) this.lapok.push(npc(n));
  }

  nyit(id) { this.#menu(); if (id) this.#lap(this.lapok.find(l => l.id === id)); else this.#lista(); if (!$('kronika').open) $('kronika').showModal(); }
  bezar() { if (!this.#szabad()) return false; const f = $('kronika-lap').querySelector('form'); $('kronika').close(); if (f) { f.remove(); this.#lap(this.irasok.idorend()); } return true; }

  #lista() { $('kronika').classList.remove('olvas'); if (!this.most && innerWidth > 760) this.#lap(this.lapok[0]); }

  #menu() {
    const m = $('kronika-menu'), csop = {}, gomb = (l, nev = l.cim) => { const b = uj('button', nev, { onclick: () => this.#lap(l) }); if (l.id === this.most?.id) b.setAttribute('aria-current', 'true'); return b; };
    m.replaceChildren(uj('h3', 'Írások és képek'), ...this.irasok.menu().map(l => gomb(l, l.felirat)));
    for (const l of this.lapok) (csop[l.csoport] ??= []).push(l);
    for (const nev of ['Vidék', 'Személyek', 'Céhek', 'Álarc Nélkül', 'Csapat', ...Object.keys(csop)]) {
      if (!csop[nev]) continue; if (nev !== 'Álarc Nélkül') csop[nev].sort((a, b) => a.cim.localeCompare(b.cim, 'hu'));   // az újság a megjelenés sorrendjében marad
      m.append(uj('h3', nev));
      m.append(...csop[nev].map(l => gomb(l)));
      delete csop[nev];
    }
  }

  #lap(l) {
    if (!l || !this.#szabad()) return; this.most = l; this.#menu(); $('kronika').classList.add('olvas');
    const c = $('kronika-lap'); c.scrollTop = 0; if (l.rajzol) { c.replaceChildren(); return l.rajzol(c); } c.replaceChildren(uj('h2', l.cim));
    const doboz = uj('div', '', { className: 'cikk' + (l.nagy ? ' ujsag' : l.csoport === 'Személyek' || l.csoport === 'Céhek' ? ' alak' : '') });
    if (l.kep) { const k = uj('div'); k.append(nagyithato(l.kep, l.cim), galeria(l)); doboz.append(k); }
    const sz = uj('div', '', { className: 'szoveg' }); sz.append(...bekezdesek(l.szoveg));
    if (!l.szoveg && !l.nagy && !l.tabla) sz.append(uj('p', 'Még nincs leírás.', { className: 'ures' }));
    if (l.npck?.length) { sz.append(uj('h4', 'Személyek')); for (const n of l.npck) sz.append(uj('button', n.nev, { className: 'mellek', onclick: () => this.#lap(this.lapok.find(x => x.id === n.id)) })); }
    if (l.tabla) sz.append(this.#tabla(l.tabla));
    if (l.tabla_ && irhato(l.sor_, this.dm)) sz.append(szerkesztoGomb(l.tabla_, l.sor_, () => this.valtozott(), this.dm));
    if (l.cel) sz.append(this.irasok.doboz(l.cel), this.jegyzetek.doboz(l.cel));
    if (l.hely) sz.append(uj('button', `Mutasd a térképen: ${l.hely.nev}`, { className: 'fo', onclick: () => { this.bezar(); this.ugras(l.hely, l.varos); } }));
    if (sz.childNodes.length) doboz.append(sz); c.append(doboz);
  }

  #tabla([fej, ...sorok]) {
    const g = uj('div', '', { className: 'gorget' }), t = uj('table'), th = uj('thead'), tb = uj('tbody'), r = uj('tr');
    r.append(...fej.map(f => uj('th', f))); th.append(r);
    for (const s of sorok) { const tr = uj('tr'); s.forEach((v, i) => tr.append(uj(i ? 'td' : 'th', v ?? '–', { className: v == null ? 'nincs' : '' }))); tb.append(tr); }
    t.append(th, tb); g.append(t); return g;
  }
}

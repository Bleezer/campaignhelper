// A kártya: ugyanazt használja a domaintérkép, a várostérkép és a gombostűk űrlapja.
import { api } from './api.js';
import { $, uj } from './elem.js';
import { bekezdesek, galeria, nagyithato } from './szoveg.js';
import { irhato, kornyezet, szerkesztoGomb, ujNpcGomb } from './szerkeszto.js';
const ALLAPOT = { jartunk: 'Jártunk itt', hallottunk: 'Hallottunk róla', ismeretlen: 'Ismeretlen vidék' };

export class Kartya {
  constructor() {
    this.dm = false; $('kartya-be').onclick = () => this.bezar();
    addEventListener('keydown', e => { if (e.key === 'Escape' && !$('kartya').hidden && !this.irnak) {     // félbehagyott űrlapot az Esc nem dob el
      this.bezar(); e.stopImmediatePropagation(); } });
  }

  // tartalom: HTML-elemek listája. zaraskor: lefut, amikor a kártya bezárul.
  mutat(cim, tartalom, zaraskor) {
    this.bezar(); this.zaraskor = zaraskor;
    $('kartya-tartalom').replaceChildren(uj('h2', cim), ...tartalom.filter(Boolean));
    $('kartya').hidden = false; $('kartya').scrollTop = 0; $('sugo').hidden = true;
  }
  bezar() { const z = this.zaraskor; this.zaraskor = null; this.ujra = this.nyitottHely = null; $('kartya').hidden = true; z?.(); }

  get irnak() { return !$('kartya').hidden && !!$('kartya').querySelector('form'); }
  // Újrarajzolja a nyitott lapot a friss adatokból, a görgetés helyét megtartva
  frissit() { if (!this.ujra) return; const f = this.ujra, y = $('kartya').scrollTop; this.zaraskor = null; f(); $('kartya').scrollTop = y; }

  // Egy hely adatlapja. A jegyzetek és a valtozott mezőt a main.js állítja be.
  hely(h, { zaraskor, gombok = [] } = {}) {
    const szerk = (t, s) => irhato(s, this.dm) && szerkesztoGomb(t, s, () => this.valtozott(), this.dm), ures = () => uj('p', 'Még nincs leírás.', { className: 'ures' });
    const ki = [h.alcim && uj('p', h.alcim, { className: 'ures' }), h.allapot && uj('p', ALLAPOT[h.allapot], { className: 'allapot' })];
    if (h.kep) ki.push(nagyithato(h.kep, h.nev), galeria(h));
    ki.push(...(h.leiras ? bekezdesek(h.leiras) : [ures()]), szerk('hely', h));
    if (/^https:\/\//.test(h.link?.url)) ki.push(uj('a', h.link.nev || 'Megnyitás', { href: h.link.url, target: '_blank', rel: 'noopener', className: 'fo' }));
    ki.push(this.irasok.doboz({ hely_id: h.id }), this.jegyzetek.doboz({ hely_id: h.id }));
    const npck = (cim, lista) => lista.length && ki.push(uj('h3', cim), ...lista.map(n => {
      const d = uj('div', '', { className: 'npc' }); if (n.kep) d.append(nagyithato(n.kep, n.nev), galeria(n));
      d.append(uj('b', n.nev), ...bekezdesek(n.leiras)); const s = szerk('npc', n); if (s) d.append(s); const i = this.irasok.doboz({ npc_id: n.id }, true); if (i) d.append(i); d.append(this.jegyzetek.doboz({ npc_id: n.id })); return d;
    }));
    npck('Hősök', h.npck.filter(n => n.hos)); npck('NPC-k', h.npck.filter(n => !n.hos));
    ki.push(ujNpcGomb({ hely_id: h.id }, () => this.valtozott()));
    for (const n of kornyezet.adatok.toroltNpck.filter(n => n.hely_id === h.id && irhato(n, this.dm))) ki.push(uj('button', `Törölt NPC visszaállítása: ${n.nev}`, { type: 'button', className: 'kis', onclick: async e => {
      e.target.disabled = true; try { const r = await api.modosit('npc', n, { torolve: null }); if (r) { Object.assign(n, r); kornyezet.adatok.besorol(); } this.valtozott(); } catch (x) { e.target.textContent = x.message; } } }));
    this.mutat(h.nev, [...gombok, ...ki], zaraskor);
    this.ujdonsagok.latta(e => e.hely === h && !e.kulcs.startsWith('iras:'));   // az írást külön kell megnyitni
    this.nyitottHely = h; this.ujra = () => this.hely(h, { zaraskor, gombok });
  }
}

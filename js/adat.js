// A kampány adatai az adatbázisból, abban az alakban, ahogy a térkép és a Krónika használja.
import { api } from './api.js';

const helyes = r => ({ ...r, terkep: r.altterkep, npck: [] });

export async function betolt() {
  const [profilok, terkepek, helySorok, npcSorok, cikkek] = await Promise.all([api.olvas('profil'), api.olvas('terkep'), api.olvas('hely', 'order=sor'), api.olvas('npc', 'order=sor'), api.olvas('cikk', 'order=sor')]);
  const helyek = new Map(helySorok.map(r => [r.id, helyes(r)])), npck = new Map(npcSorok.map(r => [r.id, { ...r }]));
  for (const n of npck.values()) helyek.get(n.hely_id)?.npck.push(n);
  const ezen = t => [...helyek.values()].filter(h => h.terkep_id === t), domain = terkepek.find(t => t.id === 'domain');
  const varosok = Object.fromEntries(terkepek.filter(t => t.id !== 'domain').map(t => [t.id, { ...t, helyek: ezen(t.id) }]));
  const mind = { hely: helyek, npc: npck, cikk: new Map(cikkek.map(c => [c.id, c])) };
  let utolso = [...helySorok, ...npcSorok, ...cikkek].reduce((m, r) => r.modositva > m ? r.modositva : m, '1970-01-01T00:00:00Z');
  return {
    profilok: new Map(profilok.map(p => [p.id, p])), ures: !domain, utak: domain?.utak ?? [], helyek: ezen('domain'), varosok, cikkek, szemelyek: [...npck.values()].filter(n => !n.hely_id),
    // Átveszi, amit a DM közben módosított. Igazat ad, ha volt változás.
    async frissit() {
      let volt = false, uj = utolso;
      for (const t in mind) for (const r of await api.olvas(t, 'modositva=gt.' + encodeURIComponent(utolso))) {
        const regi = mind[t].get(r.id); if (r.modositva > uj) uj = r.modositva;
        if (regi && regi.verzio !== r.verzio) { Object.assign(regi, r); volt = true; }
      }
      utolso = uj; return volt;
    },
  };
}

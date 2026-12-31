// A kampány adatai az adatbázisból, abban az alakban, ahogy a térkép és a Krónika használja.
import { api } from './api.js';

const helyes = r => ({ ...r, terkep: r.altterkep, npck: [] });

export async function betolt() {
  const [profilok, terkepek, helySorok, npcSorok, cikkek] = await Promise.all([api.olvas('profil'), api.olvas('terkep'), api.olvas('hely', 'order=sor'), api.olvas('npc', 'order=sor'), api.olvas('cikk', 'order=sor')]);
  const helyek = new Map(helySorok.map(r => [r.id, helyes(r)])), npck = new Map(npcSorok.map(r => [r.id, { ...r }]));
  const szemelyek = [], toroltNpck = [], hosok = [], arcok = [];   // szemelyek: akik nincsenek helyhez kötve
  // arcok: a hősök éppen nem aktív alteregói. A hosFeje megadja, melyik most az aktív.
  const hosFeje = id => { const n = npck.get(id); return n?.hos ? hosok.find(h => h.hos === n.hos)?.id ?? id : id; };
  // Minden NPC-t a helyére tesz. Új, áthelyezett vagy törölt NPC után újra le kell futnia.
  const besorol = () => {
    for (const h of helyek.values()) h.npck.length = 0; szemelyek.length = toroltNpck.length = arcok.length = 0; hosok.splice(0, hosok.length, ...[...npck.values()].filter(n => n.hos && n.aktiv));
    for (const n of [...npck.values()].sort((a, b) => a.sor - b.sor)) (n.torolve ? toroltNpck : n.hos && !n.aktiv ? arcok : helyek.get(n.hely_id)?.npck ?? szemelyek).push(n);
  };
  besorol();
  const ezen = t => [...helyek.values()].filter(h => h.terkep_id === t), domain = terkepek.find(t => t.id === 'domain');
  const varosok = Object.fromEntries(terkepek.filter(t => t.id !== 'domain').map(t => [t.id, { ...t, helyek: ezen(t.id) }]));
  const mind = { hely: helyek, npc: npck, cikk: new Map(cikkek.map(c => [c.id, c])) };
  let utolso = [...helySorok, ...npcSorok, ...cikkek].reduce((m, r) => r.modositva > m ? r.modositva : m, '1970-01-01T00:00:00Z');
  return {
    profilok: new Map(profilok.map(p => [p.id, p])), ures: !domain, utak: domain?.utak ?? [], helyek: ezen('domain'), varosok, cikkek, szemelyek, toroltNpck, hosok, arcok, hosFeje, besorol,
    mindenSor: () => Object.values(mind).flatMap(m => [...m.values()]),
    ujNpc(r) { npck.set(r.id, r); besorol(); },
    kovetkezoSor: () => Math.max(0, ...[...npck.values()].map(n => n.sor)) + 1,
    // Átveszi, amit a DM közben módosított. Igazat ad, ha volt változás.
    async frissit() {
      let volt = false, uj = utolso;
      for (const t in mind) for (const r of await api.olvas(t, 'modositva=gt.' + encodeURIComponent(utolso))) {
        const regi = mind[t].get(r.id); if (r.modositva > uj) uj = r.modositva;
        if (regi && regi.verzio !== r.verzio) { Object.assign(regi, r); volt = true; } else if (!regi && t === 'npc') { npck.set(r.id, r); volt = true; }
      }
      if (volt) besorol(); utolso = uj; return volt;
    },
  };
}

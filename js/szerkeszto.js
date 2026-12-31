// Leírás és képek szerkesztése, új NPC felvétele. A DM mindent átírhat, a játékosok a "jatekos" jelölésű helyeket
// és a saját maguk által felvett NPC-ket. A hősöket csak a saját játékosuk, a DM sem.
// A szabályt az adatbázis is betartatja, a régi szöveg pedig a naplo táblában marad.
import { api } from './api.js';
import { uj } from './elem.js';
import { kepMezo } from './kepfeltoltes.js';
const ALLAPOT = [['jartunk', 'Jártunk itt'], ['hallottunk', 'Hallottunk róla'], ['ismeretlen', 'Ismeretlen vidék']];

// A main.js tölti ki: az NPC áthelyezéséhez a helyek listája, és az adatok, ahová az új NPC kerül
export const kornyezet = { helyek: [], adatok: null };

// Helyválasztó az NPC-khez
function helyValaszto(most) {
  const s = uj('select'), op = (h, v) => uj('option', h.nev, { value: h.id, selected: h.id === most }); s.append(uj('option', 'Nincs helyhez kötve', { value: '' }));
  for (const v of new Set(kornyezet.helyek.map(([, v]) => v))) { const g = uj('optgroup', '', { label: v ? kornyezet.helyek.find(([h]) => h.terkep === v)?.[0].nev ?? v : 'Vidék' }); g.append(...kornyezet.helyek.filter(([, x]) => x === v).map(([h]) => h).sort((a, b) => a.nev.localeCompare(b.nev, 'hu')).map(h => op(h))); s.append(g); }
  return s;
}

// Szerkesztheti-e a belépett felhasználó ezt a sort?
export const irhato = (sor, dm) => sor.hos ? sor.hos === api.id : dm || !!sor.jatekos || (!!sor.felvette && sor.felvette === api.id);

// Gomb, ami új NPC-t vesz fel egy helyre vagy egy hős mellé. cel: { hely_id } vagy { gazda_id }
export const ujNpcGomb = (cel, valtozott) => szerkesztoGomb('npc', { ...cel, nev: '', leiras: '', kepek: [], felvette: api.id }, valtozott, false);

// Gomb, ami új alteregót vesz fel a saját hősömhöz
export const ujArcGomb = valtozott => szerkesztoGomb('npc', { hos: api.id, hely_id: null, nev: '', leiras: '', kepek: [], titkos: true }, valtozott, false);

// tabla: 'hely' | 'npc' | 'cikk'. A sor maga az adat, mentés után helyben frissül.
export function szerkesztoGomb(tabla, sor, valtozott, dm) {
  const mezo = tabla === 'cikk' ? 'szoveg' : 'leiras', kepes = tabla !== 'cikk', npc = tabla === 'npc' && irhato(sor, dm), friss = !sor.id;
  const b = uj('button', friss ? (sor.hos ? '+ Alteregó' : '+ NPC') : sor.hos ? 'A karakterem szerkesztése' : npc ? 'NPC szerkesztése' : kepes ? 'Leírás és képek szerkesztése' : 'Szöveg szerkesztése', { className: friss && !sor.hos ? 'mellek' : 'kis', type: 'button' });
  b.onclick = () => {
    const f = uj('form', '', { className: 'urlap' }), l = uj('label', 'Leírás („# ” a sor elején alcímet jelent)'), sz = uj('textarea', '', { rows: 10, value: sor[mezo] || '' }), hiba = uj('p', '', { className: 'hiba', hidden: true }), ment = uj('button', 'Mentés', { className: 'fo' }); hiba.setAttribute('role', 'alert');
    let all, csapat, nev, hova, gazda, hol, valodi, titkos;
    if (npc) { const a = uj('label', 'Név'); nev = uj('input', '', { required: true, maxLength: 120, value: sor.nev, autocomplete: 'off' }); a.append(nev); f.append(a); }
    l.append(sz); f.append(l);
    const kepek = kepes && kepMezo([sor.kep, ...(sor.kepek || [])].filter(Boolean)); if (kepek) f.append(kepek.elem);
    if (dm && tabla === 'hely') {
      if (sor.allapot) { const a = uj('label', 'Felfedezés'); all = uj('select'); all.append(...ALLAPOT.map(([value, nev]) => uj('option', nev, { value, selected: value === sor.allapot }))); a.append(all); f.append(a); }
      const cs = uj('label', '', { className: 'radio' }); csapat = uj('input', '', { type: 'checkbox', checked: sor.jatekos }); cs.append(csapat, uj('span', 'A játékosok is szerkeszthetik')); f.append(cs);
    }
    if (npc) { const a = uj('label', sor.hos ? 'Hol található a térképen, amikor ez az aktív?' : 'Hol található?'); hova = helyValaszto(sor.hely_id); a.append(hova); f.append(a); }
    if (npc && !sor.hos) {
      const a = uj('label', 'Melyik hőshöz tartozik?'); gazda = uj('select'); gazda.append(uj('option', 'Egyikhez sem', { value: '' }), ...kornyezet.adatok.hosok.map(h => uj('option', h.nev, { value: h.id, selected: h.id === kornyezet.adatok.hosFeje(sor.gazda_id) }))); a.append(gazda); f.append(a);
    }
    if (npc && sor.hos) {
      const a = uj('label', 'Hol ismerik ezen a néven?'), pipa = (nev, be) => { const l = uj('label', '', { className: 'radio' }), i = uj('input', '', { type: 'checkbox', checked: !!be }); l.append(i, uj('span', nev)); f.append(l); return i; };
      hol = uj('input', '', { maxLength: 120, value: sor.hol || '', autocomplete: 'off' }); a.append(hol); f.append(a);
      titkos = pipa('A karakterek ezt nem tudják', sor.titkos);
      if (![...kornyezet.adatok.hosok, ...kornyezet.adatok.arcok].some(n => n.hos === sor.hos && n.valodi && n.id !== sor.id)) valodi = pipa('Ez az igazi énje', sor.valodi);   // igazi énből egy van
    }
    f.append(hiba, ment);
    if (npc && !friss && !sor.hos) { const t = uj('button', 'NPC törlése', { type: 'button', className: 'mellek', onclick: async () => {
      if (!t.dataset.biztos) { t.dataset.biztos = 1; t.textContent = 'Biztosan törlöd?'; return; } t.disabled = true;
      try { const r = await api.modosit('npc', sor, { torolve: new Date().toISOString() }); if (!r) throw Error('Közben más módosította. Zárd be, és próbáld újra.'); Object.assign(sor, r); kornyezet.adatok.besorol(); f.remove(); valtozott(); } catch (x) { hiba.textContent = x.message; hiba.hidden = false; t.disabled = false; }
    } }); f.append(t); }
    f.append(uj('button', 'Mégse', { type: 'button', className: 'mellek', onclick: () => { f.remove(); valtozott(); } }));
    f.onsubmit = async e => {
      e.preventDefault(); hiba.hidden = true; const szol = s => { hiba.textContent = s; hiba.hidden = false; };
      if (kepek?.fut) return szol('Várd meg, amíg a képek feltöltődnek.'); ment.disabled = true;
      try {
        const k = kepek && kepek.ertek(), adat = { [mezo]: sz.value, ...(npc && { nev: nev.value.trim(), hely_id: hova.value || null }), ...(gazda && { gazda_id: gazda.value || null }), ...(hol && { hol: hol.value.trim() || null, titkos: titkos.checked }), ...(valodi && { valodi: valodi.checked }), ...(friss && sor.hos && { hos: sor.hos, aktiv: false }), ...(k && { kep: k[0] ?? null, kepek: k.slice(1) }), ...(all && { allapot: all.value }), ...(csapat && { jatekos: csapat.checked }) };
        if (npc && !adat.nev) { nev.focus(); return; }
        if (friss) { kornyezet.adatok.ujNpc(await api.uj('npc', { id: crypto.randomUUID(), sor: kornyezet.adatok.kovetkezoSor(), ...adat })); f.remove(); return valtozott(); }
        const r = await api.modosit(tabla, sor, adat);
        if (r) { Object.assign(sor, r); if (npc) kornyezet.adatok.besorol(); f.remove(); return valtozott(); }
        const [m] = await api.olvas(tabla, 'id=eq.' + encodeURIComponent(sor.id)); if (m) sor.verzio = m.verzio;
        szol(`Közben más is módosította. A mostani szöveg: „${m?.[mezo] ?? ''}” Ha újra mentesz, a te szöveged és képeid maradnak meg.`);
      } catch (x) { szol(x.message + ' A szöveged megmaradt, próbáld újra.'); }
      finally { ment.disabled = false; }
    };
    b.replaceWith(f); (nev || sz).focus();
  };
  return b;
}

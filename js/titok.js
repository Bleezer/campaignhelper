// A DM jegyzeteinek titkosítása, teljes egészében a böngészőben.
// Egy véletlen főkulcs titkosít mindent. Ezt a DM belépési jelszavából képzett kulccsal csomagoljuk be, és csak a
// csomag kerül az adatbázisba. Ha a jelszó elvész, a jegyzetek nem olvashatók többé.
// A kinyitott kulcs ezen az eszközön megmarad (nem kiolvasható formában), így nem kell újra jelszót kérni.
import { api } from './api.js';
import { uj } from './elem.js';

const KOROK = 600000, c = crypto.subtle, kod = new TextEncoder(), dekod = new TextDecoder();
const b64 = t => { let s = ''; for (const b of new Uint8Array(t)) s += String.fromCharCode(b); return btoa(s); };
const vissza = s => Uint8Array.from(atob(s), k => k.charCodeAt(0));
let kulcs = null;

async function zar(k, adat, cimke) { const iv = crypto.getRandomValues(new Uint8Array(12)), t = await c.encrypt({ name: 'AES-GCM', iv, additionalData: kod.encode(cimke) }, k, adat); return b64(iv) + '.' + b64(t); }
async function nyit(k, s, cimke) { const [iv, t] = s.split('.').map(vissza); return c.decrypt({ name: 'AES-GCM', iv, additionalData: kod.encode(cimke) }, k, t); }
async function jelszobol(jelszo, so, korok) {
  const a = await c.importKey('raw', kod.encode(jelszo.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return c.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: so, iterations: korok }, a, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const fokulcs = nyers => c.importKey('raw', nyers, 'AES-GCM', false, ['encrypt', 'decrypt']);

const veletlen = n => crypto.getRandomValues(new Uint8Array(n));

// Kulcstár a böngésző IndexedDB-jében, felhasználónként egy bejegyzéssel: { kulcs, csomag }
function tar(mod, f) {
  return new Promise((jo, rossz) => {
    const r = indexedDB.open('kampany', 1); r.onupgradeneeded = () => r.result.createObjectStore('kulcs'); r.onerror = () => rossz(r.error);
    r.onsuccess = () => { const t = r.result.transaction('kulcs', mod), k = f(t.objectStore('kulcs')); t.oncomplete = () => { r.result.close(); jo(k.result); }; t.onerror = () => { r.result.close(); rossz(t.error); }; };
  }).catch(() => undefined);      // privát ablakban nincs tár: olyankor minden betöltésnél jelszót kérünk
}

let nev = '', sor = null;
const kibont = async (jelszo, s) => { try { return await nyit(await jelszobol(jelszo, vissza(s.so), s.korok), s.csomag, 'fokulcs'); } catch { return null; } };
async function becsomagol(jelszo, nyers) { const so = veletlen(16); return { so: b64(so), korok: KOROK, csomag: await zar(await jelszobol(jelszo, so, KOROK), nyers, 'fokulcs') }; }
async function elment(jelszo, nyers) {
  const uj = await becsomagol(jelszo, nyers), r = sor ? await api.modosit('dm_kulcs', sor, uj) : await api.uj('dm_kulcs', { id: api.id, ...uj });
  if (!r) throw Error('A kulcsot közben egy másik eszköz módosította. Töltsd újra az oldalt.'); sor = r; await hasznal(nyers);
}
async function hasznal(nyers) { kulcs = await fokulcs(nyers); await tar('readwrite', t => t.put({ kulcs, csomag: sor.csomag }, api.id)); }

export const titok = {
  get nyitva() { return !!kulcs; },
  async elfelejt() { kulcs = null; await tar('readwrite', t => t.delete(api.id)); },
  // A jegyzet azonosítója is bele van kötve, így egy titkosított szöveget nem lehet másik jegyzetbe átrakni.
  // A hosszt 256-ra kerekítjük, hogy kívülről az se látszódjon, mennyi szöveg van benne.
  async zar(id, { cim, szoveg }) { const s = kod.encode(JSON.stringify([cim, szoveg])), t = new Uint8Array(Math.ceil((s.length + 1) / 256) * 256).fill(32); t.set(s); return zar(kulcs, t, id); },
  async nyit(id, s) { const [cim, szoveg] = JSON.parse(dekod.decode(await nyit(kulcs, s, id))); return { cim, szoveg }; },

  // Belépés után fut. A frissen beírt jelszóval, vagy az eszközön megőrzött kulccsal nyit, kérdés nélkül.
  async indit(felhasznalo, jelszo) {
    nev = felhasznalo; [sor] = await api.olvas('dm_kulcs');
    if (jelszo) { if (!sor) return elment(jelszo, veletlen(32)); const nyers = await kibont(jelszo, sor); if (nyers) return hasznal(nyers); this.belepoJelszo = jelszo; return; }
    const t = await tar('readonly', t => t.get(api.id)); if (t && sor && t.csomag === sor.csomag) kulcs = t.kulcs;
  },

  // Igazat ad, ha van nyitott kulcs. Csak akkor kérdez, ha tényleg kell.
  kinyit() {
    if (kulcs) return Promise.resolve(true);
    return new Promise(kesz => {
      let belepo = this.belepoJelszo; this.belepoJelszo = null;
      const d = uj('dialog', '', { className: 'ablak' }), f = uj('form', '', { className: 'urlap' }), hiba = uj('p', '', { className: 'hiba', hidden: true }), cim = uj('h2'), mi = uj('p'), l = uj('label', 'Jelszó'), m = uj('input', '', { type: 'password', id: 'kulcs-jelszo', required: true, autocomplete: 'current-password' });
      hiba.setAttribute('role', 'alert'); l.append(m); const ok = uj('button', 'Tovább', { className: 'fo' }), megse = uj('button', 'Most nem', { type: 'button', className: 'mellek', onclick: () => d.close() });
      const ujra = uj('button', 'Nem tudom a korábbit', { type: 'button', className: 'kis', onclick: async () => {
        if (!ujra.dataset.biztos) { ujra.dataset.biztos = 1; ujra.textContent = 'Új kulcs: a régi piros jegyzetek örökre olvashatatlanok lesznek. Biztos?'; return; }
        try { await elment(belepo, veletlen(32)); d.close(); } catch (x) { szol(x.message); }
      } });
      f.append(cim, mi, l, hiba, ok, megse, ujra); d.append(f); document.body.append(d);
      const szol = s => { hiba.textContent = s; hiba.hidden = false; };
      const lepes = () => { m.value = ''; ujra.hidden = !belepo; cim.textContent = belepo ? 'Korábbi jelszó' : 'DM mód'; mi.textContent = belepo ? 'A titkos jegyzeteid még egy korábbi jelszóval vannak lezárva. Írd be azt is, utána a mostanival nyílnak.' : `A titkos jegyzetek kinyitásához írd be ${nev} belépési jelszavát. Ezen az eszközön többet nem kérdezem.`; m.focus(); };
      f.onsubmit = async e => {
        e.preventDefault(); hiba.hidden = true; ok.disabled = true;
        try {
          if (!belepo) {
            // Ha a beírt jelszó közvetlenül nyitja a kulcsot (akár egy korábbi jelszó), mást nem kell kérdezni
            const rogton = sor && await kibont(m.value, sor); if (rogton) { await hasznal(rogton); return d.close(); }
            if (!await api.ellenoriz(nev, m.value)) { szol(`Hibás jelszó. ${nev} belépési jelszava kell ide.`); m.select(); return; }
            belepo = m.value; if (!sor) { await elment(belepo, veletlen(32)); return d.close(); }
            return lepes();
          }
          const nyers = await kibont(m.value, sor); if (!nyers) { szol('Ez a jelszó nem nyitja a jegyzeteket.'); m.select(); return; }
          await elment(belepo, nyers); d.close();
        } catch (x) { szol(x.message); } finally { ok.disabled = false; }
      };
      d.onkeydown = e => e.stopPropagation(); d.onclose = () => { d.remove(); kesz(!!kulcs); }; d.showModal(); lepes();
    });
  },

  // Jelszócserekor: előbb kibontjuk a régivel, a csere után becsomagoljuk az újjal.
  // Ha még nincs piros jegyzet, új kulcsot is készítünk, így a régi jelszó ismerője később sem fér hozzá semmihez.
  async csere(regi) {
    const nyers = sor && await kibont(regi, sor), van = (await api.olvas('jegyzet', `fajta=eq.dm&szerzo=eq.${api.id}&limit=1`)).length;
    if (van && !nyers) throw Error('Előbb kapcsold be a DM módot, hogy a titkos jegyzeteid kinyíljanak.');
    return ujJelszo => elment(ujJelszo, van ? nyers : veletlen(32));
  },
};

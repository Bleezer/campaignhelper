// Kapcsolat a Supabase-zel: belépés, adatok, fájlok. Külön könyvtár nélkül, sima fetch hívásokkal.
import { CIM, KULCS, TAROLO, EMAIL_VEG } from './beallitas.js';

const HELYE = 'kampany.belepes';
export class ApiHiba extends Error { constructor(uzenet, status) { super(uzenet); this.status = status; } }

let belepes = null;                                    // { access, refresh, lejar, id }
const tarbol = () => { try { return JSON.parse(localStorage.getItem(HELYE)); } catch { return null; } };
const tarba = b => { belepes = b; try { b ? localStorage.setItem(HELYE, JSON.stringify(b)) : localStorage.removeItem(HELYE); } catch { /* memóriában azért megvan */ } };
const ebbol = v => ({ access: v.access_token, refresh: v.refresh_token, lejar: Date.now() + v.expires_in * 1000, id: v.user.id });

async function hiv(ut, { method = 'GET', body, headers = {}, token } = {}) {
  let r;
  try { r = await fetch(CIM + ut, { method, body, headers: { apikey: KULCS, ...(token && { Authorization: 'Bearer ' + token }), ...headers } }); }
  catch { throw new ApiHiba('Nem érem el a kiszolgálót. Van internet?', 0); }
  if (r.ok) return r;
  const h = await r.json().catch(() => ({})); throw new ApiHiba(h.message || h.msg || h.error_description || `Hiba (${r.status})`, r.status);
}
const jsonKuld = (ut, adat, tobbi = {}) => hiv(ut, { method: 'POST', body: JSON.stringify(adat), ...tobbi, headers: { 'Content-Type': 'application/json', ...tobbi.headers } });

// A belépőjegy egy óráig él, utána újat kérünk. Egyszerre csak egy fül frissíthet, különben kiléptetnék egymást.
async function frissit(regi) {
  const munka = async () => {
    const t = tarbol(); if (t && t.access !== regi) return belepes = t;   // egy másik fül már megtette
    if (!belepes) throw new ApiHiba('Lépj be újra.', 401);
    try { tarba(ebbol(await (await jsonKuld('/auth/v1/token?grant_type=refresh_token', { refresh_token: belepes.refresh })).json())); }
    catch (e) { if (e.status >= 400 && e.status < 500 && e.status !== 429) { tarba(null); dispatchEvent(new Event('kilepett')); } throw e; }
  };
  return navigator.locks ? navigator.locks.request(HELYE, munka) : munka();
}
async function keres(ut, opciok) {
  if (!belepes) throw new ApiHiba('Lépj be újra.', 401);
  if (belepes.lejar - Date.now() < 60000) await frissit(belepes.access);
  try { return await hiv(ut, { ...opciok, token: belepes.access }); }
  catch (e) { if (e.status !== 401) throw e; await frissit(belepes.access); return hiv(ut, { ...opciok, token: belepes.access }); }
}

const cim = nev => nev.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + EMAIL_VEG;
const VISSZA = { 'Content-Type': 'application/json', Prefer: 'return=representation' };
const fajlUt = ut => ut.split('/').map(encodeURIComponent).join('/');

export const api = {
  get id() { return belepes?.id; },
  bentVan() { return !!(belepes ??= tarbol()); },
  async belep(nev, jelszo) {
    try { tarba(ebbol(await (await jsonKuld('/auth/v1/token?grant_type=password', { email: cim(nev), password: jelszo })).json())); }
    catch (e) { throw e.status === 400 ? new ApiHiba('Hibás név vagy jelszó.', 400) : e; }
  },
  // Jó-e a jelszó? A mostani belépést nem bántja.
  async ellenoriz(nev, jelszo) { try { await jsonKuld('/auth/v1/token?grant_type=password', { email: cim(nev), password: jelszo }); return true; } catch (e) { if (e.status === 400) return false; throw e; } },
  async ujJelszo(password) { await keres('/auth/v1/user', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) }); },
  async kilep() { try { await keres('/auth/v1/logout?scope=local', { method: 'POST' }); } catch { /* úgyis kilépünk */ } tarba(null); },

  // Adatok. A feltetel PostgREST-lekérdezés, például "order=sor".
  async olvas(tabla, feltetel = '', oszlopok = '*') { return (await keres(`/rest/v1/${tabla}?select=${oszlopok}${feltetel && '&' + feltetel}`)).json(); },
  async uj(tabla, sor) { return (await (await keres(`/rest/v1/${tabla}`, { method: 'POST', headers: VISSZA, body: JSON.stringify(sor) })).json())[0]; },
  // Csak akkor ment, ha a sor még azon a verzión áll, amit láttunk. Ha közben más módosította: null.
  async modosit(tabla, { id, verzio }, valtozas) {
    return (await (await keres(`/rest/v1/${tabla}?id=eq.${encodeURIComponent(id)}&verzio=eq.${verzio}`, { method: 'PATCH', headers: VISSZA, body: JSON.stringify(valtozas) })).json())[0] ?? null;
  },
  // Csak a hiányzó sorokat veszi fel, a meglévőket nem bántja (a feltöltő oldalhoz)
  async potol(tabla, sorok) { await keres(`/rest/v1/${tabla}?on_conflict=id`, { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(sorok) }); },

  // Az adatbázisban lévő függvény hívása
  async hivd(fuggveny, adat) { await keres(`/rest/v1/rpc/${fuggveny}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(adat) }); },
  // Végleges törlés. Igazat ad, ha tényleg törlődött.
  async torol(tabla, id) { return (await (await keres(`/rest/v1/${tabla}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', headers: VISSZA })).json()).length > 0; },

  // Fájlok a privát tárolóból
  async fajl(ut) { return (await keres(`/storage/v1/object/authenticated/${TAROLO}/${fajlUt(ut)}`)).blob(); },
  async feltolt(ut, blob, felulir = true) { await keres(`/storage/v1/object/${TAROLO}/${fajlUt(ut)}`, { method: 'POST', headers: { 'Content-Type': blob.type, ...(felulir && { 'x-upsert': 'true' }) }, body: blob }); },
  async torolFajl(utak) { if (utak.length) await keres(`/storage/v1/object/${TAROLO}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: utak }) }); },
};

// Egy <img> nem tud belépőjegyet küldeni, ezért a képet letöltjük, és helyi címet adunk neki.
const kepek = new Map();
export function kepCim(ut) {
  if (!kepek.has(ut)) kepek.set(ut, api.fajl(ut).then(b => URL.createObjectURL(b), e => { kepek.delete(ut); throw e; }));
  return kepek.get(ut);
}

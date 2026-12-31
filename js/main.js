// Innen indul minden: betölti az adatokat, összeköti a részeket, és képkockánként rajzol.
import { Megjelenito, S } from './megjelenito.js';
import { Kamera } from './kamera.js';
import { Kodterkep } from './kodterkep.js';
import { Feliratok } from './feliratok.js';
import { Varos } from './varos.js';
import { Kartya } from './kartya.js';
import { Jegyzetek } from './jegyzetek.js';
import { Irasok } from './irasok.js';
import { kornyezet } from './szerkeszto.js';
import { Ujdonsagok } from './ujdonsagok.js';
import { Kronika } from './kronika.js';
import { $, uj } from './elem.js';
import { api } from './api.js';
import { titok } from './titok.js';
import { belepes } from './belepo.js';
import { jelszoCsere } from './jelszo.js';
import { betolt } from './adat.js';

const nyugodt = matchMedia('(prefers-reduced-motion: reduce)').matches;   // aki kevés mozgást kér

async function indul() {
  const jelszo = await belepes(); addEventListener('kilepett', () => location.reload());
  const adatok = await betolt(), { helyek, utak, varosok } = adatok, en = adatok.profilok.get(api.id);
  if (!en) throw Error('Ez a felhasználó nincs a csapatban.');
  if (adatok.ures) throw Error('Az adatbázis még üres. Nyisd meg az eszkozok/feltoltes.html oldalt.');
  const adat = JSON.parse(await (await api.fajl('adatok/elemek.json')).text());
  const W = adat.szelesseg, H = adat.magassag, tx = x => (x - W / 2) / S, tz = y => (y - H / 2) / S;   // térképpont -> tér

  const kod = new Kodterkep(W, H, helyek, utak, nyugodt);
  const kep = new Megjelenito($('terkep'), adat, kod, nyugodt);
  await kep.betolt();

  const kezdo = () => innerWidth < innerHeight ? { x: tx(500), z: tz(400), d: 11, fordul: -.08, dol: .85 } : { x: tx(590), z: tz(430), d: 9.6, fordul: -.1, dol: .72 };
  const kamera = new Kamera($('terkep'), W / S, H / S, kezdo, nyugodt);
  const kiir = (x, y) => $('koord').textContent = `x: ${Math.round(x)}, y: ${Math.round(y)}`;
  const talaj = (x, z) => kep.magassag(x * S + W / 2, z * S + H / 2);
  let dm = false;

  // A részek összekötése
  const kartya = new Kartya(), tuk = kartya.jegyzetek = new Jegyzetek(kartya, adatok.profilok, () => valtozott());
  const mindenHely = [...helyek.map(h => [h, null]), ...Object.entries(varosok).flatMap(([id, v]) => v.helyek.map(h => [h, id]))];
  Object.assign(kornyezet, { helyek: mindenHely, adatok });
  const irasok = kartya.irasok = tuk.irasok = new Irasok(adatok, mindenHely, tuk, () => valtozott()), jelol = f => f.jelol(h => tuk.vanItt(h), h => irasok.vanItt(h), h => ujdonsagok.vanItt(h));
  const nyit = h => {                                         // egy hely a domaintérképen
    const gombok = [];
    if (h.terkep) gombok.push(uj('button', 'Várostérkép megnyitása', { className: 'fo', onclick: () => { kartya.bezar(); varosNyit(h.terkep); } }));
    kartya.hely(h, { gombok, zaraskor: () => feliratok.kijelol(null) });
    feliratok.kijelol(h); kamera.odarepul(tx(h.x), tz(h.y));
  };
  const feliratok = new Feliratok($('feliratok'), helyek, nyit);
  const varosNyit = id => { varos.nyit(id, dm); jelol(varos.feliratok); varos.rajzol(); };
  const varosHely = h => { kartya.hely(h, { zaraskor: () => { varos.feliratok.kijelol(null); if (varos.adat) varos.rajzol(); } }); varos.feliratok.kijelol(h); varos.rajzol(); };
  const varos = new Varos(varosok, {
    koppintas: (x, y) => { kiir(x, y); tuk.koppintas(varos.id, x, y); },
    kattintas: h => varosHely(h),
    rajzolas: () => tuk.elhelyez(varos.id, t => varos.pont(t)),
    zaraskor: () => { kartya.bezar(); tuk.mod(false); },
  });
  kamera.koppintas = (px, py) => {
    const p = kamera.talajra(px, py, talaj); if (!p) return;
    const x = p[0] * S + W / 2, y = p[1] * S + H / 2; if (x < 0 || y < 0 || x > W || y > H) return;
    kiir(x, y); tuk.koppintas('domain', x, y);
  };
  const kronika = new Kronika({ ...adatok, helyek: mindenHely }, irasok, tuk, (h, v) => ugrik(h, v, v ? varosHely : nyit), () => valtozott());
  // Egy ponthoz visz a megfelelő térképen, és kinyitja a kártyáját
  const ugrik = (p, v, mutat) => { kartya.bezar(); if (v) { varosNyit(v); varos.kozep(p); } else { if (varos.adat) varos.bezar(); kamera.odarepul(tx(p.x), tz(p.y)); } mutat(p); };
  irasok.ugras = ({ hely, varos: v, tu }) => { if (!kronika.bezar()) return; tu ? ugrik(tu, tu.terkep_id === 'domain' ? null : tu.terkep_id, j => tuk.mutat(j)) : ugrik(hely, v, v ? varosHely : nyit); };
  const mindJelol = () => { tuk.frissit(); jelol(feliratok); if (varos.adat) { jelol(varos.feliratok); varos.rajzol(); } kronika.jelez(); };
  const ujdonsagok = kartya.ujdonsagok = tuk.ujdonsagok = irasok.ujdonsagok = kronika.ujdonsagok = new Ujdonsagok({
    adatok, helyek: mindenHely, jegyzetek: tuk, irasok, jelol: mindJelol,
    ugras: { hely: (hely, v) => irasok.ugras({ hely, varos: v }), tu: tu => irasok.ugras({ tu }), lap: id => kronika.nyit(id), iras: id => irasok.nyit(irasok.lapja(id)) },
  });
  addEventListener('beforeunload', e => { if (document.querySelector('#kronika-lap form')?.piszkos) e.preventDefault(); });
  // Bármi változott: a térkép jelölései, a nyitott kártya és a Krónika is frissül
  const valtozott = kartya.valtozott = () => {
    ujdonsagok.szamol(); mindJelol();
    if (!kartya.irnak) kartya.frissit(); if (!kronika.irnak) kronika.frissit();
  };
  if (en.dm) await titok.indit(en.nev, jelszo).catch(e => console.warn('DM-kulcs:', e.message));
  await Promise.all([tuk.betolt(), irasok.betolt()]); await ujdonsagok.betolt(); valtozott();
  // Percenként kétszer, és amikor visszatérünk a lapra, megnézzük, írt-e valaki valamit
  const szinkron = async () => { if (document.hidden || szinkron.fut) return; szinkron.fut = true; try { if ((await Promise.all([tuk.betolt(), irasok.betolt(), adatok.frissit(), ujdonsagok.betolt()])).some(Boolean)) valtozott(); } catch (e) { console.warn('Szinkron:', e.message); } szinkron.fut = false; };
  setInterval(szinkron, 30000); addEventListener('focus', szinkron);
  document.fonts?.ready.then(() => { for (const h of helyek) h.sz = 0; });   // a betűtípus megérkezése után újramérjük a neveket

  // DM mód: eltűnik a köd, előjönnek a titkos jegyzetek, és szerkeszthetők a leírások.
  // A DM-nél magától bekapcsol. Ki is kapcsolható, ha a játékosok nézetét akarja látni.
  const dmMod = async be => {
    $('dm-hiba').textContent = '';
    if (be) { try { be = await titok.kinyit(); } catch (e) { be = false; $('dm-hiba').textContent = e.message; } }
    await tuk.dmMod(be); dm = kod.dm = feliratok.dm = be; kronika.dm = kartya.dm = be || en.szerkeszto;
    if (!be && kartya.irnak) kartya.bezar();
    $('dm').checked = be; $('dm-jel').hidden = !be; document.body.classList.toggle('dm', be); valtozott();
  };
  kronika.dm = kartya.dm = !!en.szerkeszto;   // a szerkesztő mindig szerkeszthet, de nem lát titkokat
  $('dm-sor').hidden = !en.dm; $('dm').onchange = e => dmMod(e.target.checked); $('dm-jel').onclick = () => dmMod(false);
  $('ki').textContent = en.nev; $('jelszocsere').onclick = () => jelszoCsere(en);
  $('kilep').onclick = async () => { await titok.elfelejt(); await api.kilep(); location.reload(); };

  // gombok és csúszkák
  const gomb = (id, f, v) => $(id).onclick = () => { if (varos.adat && v) return v(); f(); kamera.hatarol(); };
  gomb('balra', () => kamera.cel.fordul -= .3); gomb('jobbra', () => kamera.cel.fordul += .3);
  gomb('kozel', () => kamera.cel.d *= .78, () => varos.nagyit(1.3)); gomb('tavol', () => kamera.cel.d /= .78, () => varos.nagyit(1 / 1.3));
  gomb('alap', () => { kamera.alaphelyzet(); kartya.bezar(); }, () => varos.igazit());
  $('beallit').onclick = () => { const p = $('panel'); p.hidden = !p.hidden; $('beallit').setAttribute('aria-expanded', !p.hidden); };
  $('dombor').oninput = e => kep.dombor = +e.target.value;
  $('kod').oninput = e => kep.kod = +e.target.value;

  let elozo = 0, ido = 0, db = 0, lassu = 0;
  function kocka(most) {
    requestAnimationFrame(kocka);
    const dt = Math.min((most - elozo) / 1000, .1); elozo = most; if (varos.adat) return;   // a várostérkép alatt pihen
    ido += dt; db++;
    if (ido > 1) {
      const fps = db / ido; $('fps').textContent = Math.round(fps); ido = db = 0;
      if (fps < 32 && ++lassu > 1 && kep.pontossag > .75) { kep.pontossag = Math.max(.75, kep.pontossag * .8); lassu = 0; kep.meretez(); }   // gyenge gépen kisebb felbontás
    }
    kamera.leptet(dt);
    kep.rajzol(kamera, nyugodt ? 20 : most / 1000 + 20, dt);
    feliratok.elhelyez(h => kamera.kepernyore(tx(h.x), kep.magassag(h.x, h.y) + h.magas * kep.allas, tz(h.y)));
    tuk.elhelyez('domain', t => kamera.kepernyore(tx(t.x), kep.magassag(t.x, t.y), tz(t.y)));
  }
  $('uzenet').hidden = true; requestAnimationFrame(kocka);
  if (en.dm) await dmMod(true);
  if (!kartya.irnak) ujdonsagok.nyit();
}
indul().catch(e => { console.error(e); $('uzenet').hidden = false; $('uzenet').textContent = 'A térkép nem tudott elindulni: ' + e.message; });

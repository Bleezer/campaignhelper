// Innen indul minden: betölti az adatokat, összeköti a részeket, és képkockánként rajzol.
import { Megjelenito, S } from './megjelenito.js';
import { Kamera } from './kamera.js';
import { Kodterkep } from './kodterkep.js';
import { Feliratok } from './feliratok.js';
import { Varos } from './varos.js';
import { Kartya } from './kartya.js';
import { Gombostuk } from './gombostuk.js';
import { Kronika } from './kronika.js';
import { $, uj } from './elem.js';

const nyugodt = matchMedia('(prefers-reduced-motion: reduce)').matches;   // aki kevés mozgást kér
const json = async ut => (await fetch(ut)).json();

async function indul() {
  const [adat, { helyek, utak, varosok }, kronikaAdat] = await Promise.all(['elemek', 'helyek', 'kronika'].map(n => json(`adatok/${n}.json`)));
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
  const kartya = new Kartya(), tuk = new Gombostuk(kartya);
  const nyit = h => {                                         // egy hely a domaintérképen
    const gombok = [];
    if (h.terkep) gombok.push(uj('button', 'Várostérkép megnyitása', { className: 'fo', onclick: () => { kartya.bezar(); varos.nyit(h.terkep, dm); } }));
    kartya.hely(h, { gombok, zaraskor: () => feliratok.kijelol(null) });
    feliratok.kijelol(h); kamera.odarepul(tx(h.x), tz(h.y));
  };
  const feliratok = new Feliratok($('feliratok'), helyek, nyit);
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
  const kronika = new Kronika(kronikaAdat, helyek, varosok, (h, v) => { kartya.bezar(); if (v) { varos.nyit(v, dm); varos.kozep(h); varosHely(h); } else { if (varos.adat) varos.bezar(); nyit(h); } });
  tuk.valtozott = () => varos.adat && varos.rajzol();
  await tuk.betolt();
  document.fonts?.ready.then(() => { for (const h of helyek) h.sz = 0; });   // a betűtípus megérkezése után újramérjük a neveket

  // DM mód: eltűnik a köd, előjönnek a titkos helyek és a mesélői jegyzetek.
  // Ez egyelőre csak nézet. Valódi védelmet a belépés ad majd.
  const dmMod = be => {
    dm = kod.dm = kronika.dm = kartya.dm = feliratok.dm = be; if (varos.feliratok) varos.feliratok.dm = be;
    $('dm').checked = be; $('dm-jel').hidden = !be; document.body.classList.toggle('dm', be);
    tuk.dmMod(be); if (varos.adat) varos.rajzol(); kartya.ujra?.();
    const n = kartya.ujra && (varos.adat ? varos.feliratok : feliratok); if (n && kartya.nyitottHely) n.kijelol(kartya.nyitottHely);
  };
  $('dm').onchange = e => dmMod(e.target.checked); $('dm-jel').onclick = () => dmMod(false);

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
}
indul().catch(e => { $('uzenet').hidden = false; $('uzenet').textContent = 'A térkép nem tudott elindulni: ' + e.message; });

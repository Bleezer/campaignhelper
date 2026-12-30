# Kampánytérkép

Domború, ködös, interaktív térkép a D&D-kampányhoz. Keretrendszer és telepítés nélkül fut a böngészőben.

## Indítás

A `index.html` dupla kattintással **nem** indul el: a böngésző fájlból nem tölt be modulokat és adatokat. Kell hozzá egy kis helyi kiszolgáló. Válassz egyet:

- **VS Code:** telepítsd a *Live Server* bővítményt, nyisd meg a mappát, majd jobb alul **Go Live**.
- **Python:** a mappában `python -m http.server 8000`, majd a böngészőben `http://localhost:8000`.

## Hely felvétele vagy módosítása

Minden hely az `adatok/helyek.json` fájlban van:

```json
{"id":"domb", "nev":"Domb", "x":1006, "y":622, "magas":0.85, "allapot":"ismeretlen", "sugar":130,
 "leiras":"", "npck":[{"nev":"", "leiras":""}]}
```

| Mező | Jelentése |
|---|---|
| `x`, `y` | hely a térképen. Az oldalon a **Beállítás** panel kiírja az utoljára megérintett pontot |
| `magas` | milyen magasan lebegjen a felirat |
| `nagy` | `true` esetén nagyobb betűs |
| `allapot` | `jartunk` (tiszta), `hallottunk` (félig ködös), `ismeretlen` (ködös) |
| `sugar` | mekkora körben oszlik el a köd |
| `leiras`, `npck`, `kep` | ami a kártyán megjelenik. A `kep` egy kép útvonala, például `kepek/domb.jpg` |
| `dm` | mesélői jegyzet, csak DM módban látszik. NPC-nél is használható |
| `titkos` | `true` esetén a hely (vagy az NPC) csak DM módban jelenik meg |
| `alcim` | rövid sor a név alatt, például a hely régi neve |
| `link` | gomb a kártyán: `{"nev":"Belépés a házba", "url":"https://..."}` |
| `terkep` | ha van saját térképe, annak a neve a `varosok` részből |

Az `utak` azokat a vonalakat írja le, amelyek mentén szintén eloszlott a köd. A `varosok` alatt a várostérképek vannak, ugyanilyen `helyek` listával. Ott a `terulet: true` negyedet vagy tájat jelöl: pötty nélküli, dőlt felirat.

## DM mód és gombostűk

A **DM mód** a Beállításban kapcsolható. Egyelőre csak nézet: aki megnyitja az `adatok/helyek.json` fájlt, látja a `dm` és `titkos` részeket is. **Belépés nélkül ne írj bele valódi titkot.**

A **gombostűk** háromfélék: privát (kék), közös (piros) és titkos DM (sárga, csak DM módban látszik és hozható létre). Most a böngészőben tárolódnak, ezért csak azon az eszközön látszanak, ahol leszúrtad őket. A tárolás egyetlen fájlban van (`js/tarolo.js`), ezt cseréljük majd közös adatbázisra.

## Krónika

Az `adatok/kronika.json` tartalmazza a leírásokat, az újságokat és a hírnevet (`cikkek`), valamint azokat a személyeket, akik egyik helyhez sem tartoznak (`szemelyek`). A helyekhez írt NPC-k és a `ceh: true` jelölésű helyek maguktól bekerülnek. A szövegben a sor eleji `# ` alcímet jelent.

## Mi hol van?

Ebben a sorrendben érdemes olvasni:

1. `index.html`: az oldal váza
2. `js/main.js`: innen indul minden, összeköti a többit
3. `js/elem.js`, `js/kartya.js`, `js/feliratok.js`: kártyák és feliratok, sima DOM-kezelés
   A `js/szoveg.js` és a `js/kronika.js` a hosszabb szövegek és a Krónika.
4. `js/tarolo.js`, `js/gombostuk.js`: gombostűk és a tárolásuk
5. `js/varos.js`: a nagyítható várostérkép
6. `js/kodterkep.js`: hol van köd (egy kis fekete-fehér kép)
7. `js/kamera.js`: mozgatás, forgatás, nagyítás
8. `js/megjelenito.js`: a 3D-s rajzolás WebGL-lel
9. `js/arnyalok.js`: a videokártyán futó kis programok (GLSL)
10. `js/matek.js`: vektorok és mátrixok

A `stilus.css` a kinézet. Az `eszkozok/terkep_vago.py` a rajzolt térképből készíti el a `kepek/` mappa képeit. Csak akkor kell, ha a térkép változik.

### Kis gyakorlatok

- Írd át a `main.js`-ben a kezdő nézetet (`kezdo`).
- Az `arnyalok.js`-ben változtasd meg a fény irányát vagy a köd színét.
- A `megjelenito.js`-ben a `RETEG` a ködrétegek száma. Nézd meg, mit tesz a képkockaszámmal.

## Git

Az `adatok/`, `kepek/` és `forras/` mappa szándékosan kimarad (lásd `.gitignore`), mert a kód később nyilvános lehet, a kampány viszont nem. **Ezekről a mappákról külön készíts másolatot.**

```
git init
git add .
git status
git commit -m "Elso valtozat: teljes domainterkep"
```

A `git status` listájában a három kihagyott mappának nem szabad megjelennie.

# Kampánytérkép

Domború, ködös, interaktív térkép a D&D-kampányhoz. Keretrendszer és telepítés nélkül fut a böngészőben.

## Indítás

A `index.html` dupla kattintással **nem** indul el: a böngésző fájlból nem tölt be modulokat és adatokat. Kell hozzá egy kis helyi kiszolgáló. Válassz egyet:

- **VS Code:** telepítsd a *Live Server* bővítményt, nyisd meg a mappát, majd jobb alul **Go Live**.
- **Python:** a mappában `python -m http.server 8000`, majd a böngészőben `http://localhost:8000`.

## Honnan jönnek az adatok?

Az oldal belépés után mindent a Supabase-ből tölt be: a szövegeket az adatbázisból, a képeket a privát tárolóból.
Az `adatok/` és a `kepek/` mappa csak a feltöltéshez kell. A cím és a nyilvános kulcs a `js/beallitas.js` fájlban van.

**Feltöltés:** indítsd el a helyi kiszolgálót, nyisd meg az `eszkozok/feltoltes.html` oldalt, és lépj be DM joggal. A képeket frissíti, az új sorokat felveszi, a már fent lévő szövegeket nem írja felül. Azokat az oldalon szerkeszti a DM.

Az adatbázis felépítése és a jogosultságok az `adatbazis/` mappában vannak, SQL-ben.

## Jegyzetek és gombostűk

| Fajta | Ki látja | Ki szerkeszti |
|---|---|---|
| Közös (kék) | mindenki | mindenki |
| Saját (sárga) | a szerző és a DM | a szerző |
| DM (piros) | a DM, a DM-jelszóval | a DM |

A piros jegyzetek a böngészőben, AES-GCM titkosítással készülnek el, az adatbázisba csak a titkosított szöveg kerül. A kulcsot a DM belépési jelszava nyitja, külön jelszó nincs. **Ha a DM elfelejti a jelszavát, vagy más állítja vissza neki, a korábbi piros jegyzetek nem olvashatók többé.** A jelszót ezért az oldalon, a ☰ menüben érdemes cserélni. Törléskor semmi nem vész el végleg, a korábbi változatok a `naplo` táblában maradnak.

## Hősök és bástyák

A hősök is NPC-sorok, de a `hos` mező egy játékoshoz köti őket: csak ő szerkesztheti a sajátját, a DM sem, és törölni nem lehet. Egy hősnek több alteregója lehet: ezek ugyanahhoz a játékoshoz tartozó NPC-sorok, fülként látszanak a hős lapján, és mindig pontosan egy `aktiv` közülük. A bástyák a `bastya` jelölésű helyek. Mindkettő alá vehető fel NPC a Krónikában, a **+ NPC** gombbal: a menüben alattuk jelenik meg.

## Újdonságok

Belépéskor az **Amíg nem jártál itt** lista mutatja, mit tettek közzé vagy módosítottak a többiek. A térképen fénylő név vagy gombostű jelzi ugyanezt. Amit megnyitsz, az lekerül a listáról. Az állapot a fiókhoz tartozik (`latogatas` tábla), ezért minden eszközön egyezik. Saját jegyzet, DM-jegyzet és piszkozat sosem kerül bele.

## Szerkesztő felhasználó

A `Developer` fiók karbantartásra való (`profil.szerkeszto`). Minden helyet, NPC-t és Krónika-lapot szerkeszthet, és más nevében is tölthet fel írást. A sárga és piros jegyzeteket, a piszkozatokat és a hősöket nem éri el.

## NPC-k

Bárki vehet fel újat a hely kártyájának alján, a **+ NPC** gombbal. A játékos a saját maga által felvettet szerkesztheti és törölheti, a DM mindet. Az **NPC szerkesztése** alatt a név, a leírás, a képek és a hely is átírható, ott lehet törölni is. A törölt NPC a hely kártyáján visszaállítható.

## Írások és képek

A Krónika első része a játékosok írásaié és rajzaié, időrendben. Egy darab tartozhat helyhez, NPC-hez vagy gombostűhöz: ott a kártyán is megjelenik, a térképen pedig egy kis toll jelzi.

- **Piszkozat:** csak a szerző látja, a DM sem. Ugyanez igaz a piszkozat képeire és korábbi változataira. (Aki a Supabase vezérlőpultját kezeli, ott minden sort lát.)
- **Közzétett:** az egész csapat olvassa, csak a szerző szerkeszti.
- **Más nevében** csak DM-jogú felhasználó tölthet fel, és csak közzétett darabot. Azt utána a szerző és a feltöltő is javíthatja.

A szabályokat az `adatbazis/003_irasok.sql` írja le.

## Ki mit szerkeszthet?

A leírásokat és képeket a DM írja, kivéve a `jatekos` jelölésű helyeket (most a Le Dernier Bal és a Dragolov Kúria): azokat az egész csapat. A jelölést a DM a szerkesztőben állítja. Az új képek a tároló `feltoltes/` mappájába kerülnek, lekicsinyítve.

## Mi hol van?

Ebben a sorrendben érdemes olvasni:

1. `index.html`: az oldal váza
2. `js/main.js`: innen indul minden, összeköti a többit
3. `js/elem.js`, `js/szoveg.js`, `js/kartya.js`, `js/feliratok.js`: kártyák és feliratok, sima DOM-kezelés
4. `js/api.js`, `js/belepo.js`, `js/adat.js`: kapcsolat a Supabase-zel, könyvtár nélkül, `fetch` hívásokkal
5. `js/jegyzetek.js`, `js/szerkeszto.js`, `js/kepfeltoltes.js`: jegyzetek, gombostűk, a leírások szerkesztése. Az ütközésvédelem (optimistic locking) az `api.modosit` hívásban van
6. `js/titok.js`, `js/jelszo.js`: a DM-jegyzetek titkosítása, jelszócsere
7. `js/ujdonsagok.js`: mi történt, amíg nem jártál itt
7. `js/irasok.js`, `js/beillesztes.js`: a játékosok írásai, és a dőlt betűk megtartása beillesztéskor
7. `js/kronika.js`, `js/varos.js`: a Krónika és a várostérkép
8. `js/kodterkep.js`, `js/kamera.js`: a köd helye és a mozgatás
9. `js/megjelenito.js`, `js/arnyalok.js`, `js/matek.js`: a 3D-s rajzolás WebGL-lel

A `stilus.css` a kinézet. Az `eszkozok/terkep_vago.py` a rajzolt térképből készíti el a `kepek/` mappa képeit. Csak akkor kell, ha a térkép változik.

### Kis gyakorlatok

- Írd át a `main.js`-ben a kezdő nézetet (`kezdo`).
- Az `arnyalok.js`-ben változtasd meg a fény irányát vagy a köd színét.
- A `megjelenito.js`-ben a `RETEG` a ködrétegek száma. Nézd meg, mit tesz a képkockaszámmal.

## Ébren tartás

Az ingyenes Supabase egy hét csend után leáll. A `.github/workflows/ebren.yml` ezért naponta megszólítja. Az eredmény a GitHub Actions lapján látszik, ott kézzel is indítható. Ha a projekt mégis leállna, a Supabase vezérlőpultján lehet visszakapcsolni.

## Git

Az `adatok/`, `kepek/` és `forras/` mappa szándékosan kimarad (lásd `.gitignore`), mert a kód később nyilvános lehet, a kampány viszont nem. **Ezekről a mappákról külön készíts másolatot.**

```
git init
git add .
git status
git commit -m "Elso valtozat: teljes domainterkep"
```

A `git status` listájában a három kihagyott mappának nem szabad megjelennie.

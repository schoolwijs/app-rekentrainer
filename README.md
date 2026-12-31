# Rekentrainer

Hoofdrekenen in korte reeksen, zonder tijdsdruk, van het 1ste leerjaar tot de 3de graad secundair. De bundel bevat vijf varianten:

1. **Tafeltrainer** (`tafeltrainer`) — maaltafels van 1 tot 10 (2de–4de leerjaar, `lo:l4-2-2-17`)
2. **Deeltafels** (`deeltafels`) — deeltafels van 1 tot 10 met altijd een geheel getal als uitkomst (2de–4de leerjaar, `lo:l4-2-2-17`)
3. **Plus en min tot 20** (`plus-en-min-tot-20`) — optellen en aftrekken tot 5, tot 10 en tot 20 zonder en met brug (1ste–2de leerjaar, `lo:l4-2-2-16`)
4. **Plus en min tot 100** (`plus-en-min-tot-100`) — tientallen naar analogie met tot 20 (`lo:l4-2-2-22`) en optellen/aftrekken tot 100 zonder brug, brug met een klein getal (`58 + 7`) en brug met een groot getal (`36 + 17`) (2de–3de leerjaar, `lo:l4-2-2-18`)
5. **Tafels tot 100** (`tafels-tot-100`) — uit het hoofd vermenigvuldigen tot 100 × 100 (bv. `99 × 53`, `48 × 52`, `87 × 64`) met een aangepaste secundaire lay-out, splitsingshulp en 4-cijferig klavier (3de–6de middelbaar, `so2:doorstroom-sc6-06-03`, `so2:dubbele-sc6-06-03`)

![De Tafeltrainer op een Chromebook](screenshot.png)

Dit is de uitgewerkte Hero App van [Schoolwijs](https://www.schoolwijs.be), gebouwd op het hero-sjabloon
[`template-app`](https://github.com/schoolwijs/template-app). De motor van het sjabloon regelt de reeks, het terugbrengen van foute sommen en het leerbewijs. Deze repo
levert de leerstof, de uitleg bij fouten en het uiterlijk: een rustige kaart over de volledige hoogte, met een grote som en een toetsenbord.

## Zo oefent een leerling

1. **Kies wat je oefent**: tik op één of meer tafels of onderdelen (en bij plus en min op *Plus*, *Min* of *Allebei*) en druk op *Start mijn reeks*. De leerkracht kan de keuze en het aantal vragen ook vooraf vastleggen bij het toewijzen.
2. **Beantwoord de som.** De som staat groot in beeld. De leerling typt het antwoord op het toetsenbord van de app, of op een gewoon toetsenbord, en drukt op *Controleer*.
3. **Meteen feedback.** Is het antwoord juist, dan staat er *Helemaal goed!*. Is het fout, dan volgt een vriendelijke, concrete uitleg (bv. de buurtafel, het verband met de maaltafel of de analogie bij tientallen). Bij plus en min staat er een tekening bij: stippen in tienvakken tot 20, en twee beentjes onder het tweede getal bij een brug tot 100. De eerste som met een brug begint met een voorbeeld. Een foute som komt na drie andere vragen één keer terug, in de plaats van een nieuwe som, en vroeg in de volgende reeks. Een reeks heeft dus altijd evenveel vragen als je koos.
4. **Resultaat**: de score en de sommen om nog eens te oefenen.

In de tafel van 4 staat de 4 achteraan: `1 × 4`, `2 × 4`, `3 × 4`.

Een vaardigheid is beheerst als de leerling acht verschillende sommen kan. Een fout haalt die som er weer af. Opende de leerling *Toon splitsing*, dan telt het antwoord daar niet voor mee.

Op het digibord (modus `classroom`) staat de som nog groter. De leerkracht toont het antwoord met *Toon antwoord* en gaat
met *Volgende* naar de volgende som. Een getoond antwoord telt niet als antwoord van de klas.
Een leerkracht die de app probeert, kan met **Verkennen** een vaardigheid en een scherm kiezen.

De vier lagere-schoolvarianten (`tafeltrainer`, `deeltafels`, `plus-en-min-tot-20` en `plus-en-min-tot-100`) ondersteunen ook afdrukken op papier:
- **Leerlingzijde**: via de knop *Print drilkaartjes* onder *Start mijn reeks*, op basis van de actief gekozen instellingen.
- **Leerkrachtzijde**: via *Oefen op papier* op de pagina van de app (zie hieronder). In **Geef een taak** staat geen knop om af te drukken.
- **Twee formaten**: dubbelzijdige A4-drilkaartjes (voor- en achterkant horizontaal gespiegeld voor omslaan langs de lange zijde, in 5×9, 4×8 of 3×6) of een A4-invulblad met optionele verbetersleutel. De secundaire variant `tafels-tot-100` heeft geen drilkaartjes.

## Oefen op papier

De vier lagere-schoolvarianten hebben een leerkrachtkant (`teacher` in het manifest) met twee tabs.

**Afdrukken.** Je kiest wat de klas oefent, invulbladen of drilkaartjes, en voor wie:

- **Elke leerling apart.** Naam en nummer staan al op het blad. De sommen die bij die leerling onlangs vaak fout gingen, komen eerst aan bod: elk meestal twee keer, en samen hoogstens twee derde van het blad. In de code onderaan passen er 8 tot 15, naargelang je keuze. De andere sommen komen uit dezelfde keuze. Zonder resultaten krijgt een leerling een gewone mix. Op het blad staat niet dat een som moeilijk is.
- **Zonder naam.** Eén blad voor iedereen. De leerling schrijft zelf een naam en een klasnummer.

**Verbeteren.** Dat doe je met je gsm:

1. **Tik op *Scan de bladen*.** Hou elk invulblad even stil voor de camera. De app zoekt de vier zwarte blokjes, leest de code onderaan en leest het cijfer in elk vakje. Gaat de camera niet open, dan kun je opnieuw proberen of van elk blad een foto nemen.
2. **Tik op wat fout is.** De app toont enkel wat ze niet zeker weet: links wat de leerling schreef, rechts het juiste antwoord. Een verbetering naast de vakjes staat ook op het beeld. Tik daarna op *De rest is juist*. Elk antwoord blijft staan met een groen of rood kader, en je kunt het nog veranderen. Dat geldt ook voor wat de app zelf fout rekende.
3. **Tik op *Zet in Resultaten*.** Pas dan gaan de antwoorden naar Schoolwijs, per som en per leerling. Hetzelfde blad telt één keer. Een som die niet is ingevuld, telt niet mee. Een leerling krijgt er geen XP voor.

Drilkaartjes verbeter je niet met een foto.

**De app proberen.** Wie de app in Schoolwijs probeert, vindt op het startscherm de knop *Oefen op papier (voor de leerkracht)*. Zonder Schoolwijs open je de leerkrachtkant met `?scherm=leerkracht` in de URL. De klas en haar resultaten zijn dan verzonnen, en de app bewaart niets.

Zo werkt het:

- **De foto's blijven op het toestel.** Sluit je de app, dan zijn ze weg.
- **De app beslist niet met AI of een antwoord juist is.** Een klein model leest de cijfers. Daarna vergelijkt de app het getal met de uitkomst.
- **De code bevat geen naam.** Ze bevat de keuzes, de moeilijke sommen, een toevalsgetal en een getal van 20 bits dat enkel de app van die klas aan een leerling kan koppelen. Daarmee maakt de app dezelfde oefeningen opnieuw. Maakt een nieuwe versie andere oefeningen, dan weigert ze het oude blad.
- **Een klasnummer op een blad zonder naam leest de app ook.** Je ziet het nummer naast de naam, en je kunt een andere leerling kiezen. Dat kan ook bij een blad met een naam van iemand die niet in deze klas zit.
- **Schoolwijs toont de camera** en geeft het beeld door met `sw.camera`, want een browser geeft geen camera aan een app in een sandbox. Daarvoor staat `camera` in `uses`. Schoolwijs bewaart geen beelden. Zonder camera, of als die niet opengaat, toont de app *Neem een foto* (`<input type="file" capture>`). Het toestel beslist zelf of het dan meteen de camera opent.
- **De resultaten van de klas** komen van `sw.evidence.ofClass()`. De antwoorden van een blad voegt de app toe aan het leerbewijs met `sw.evidence.add()` en `medium: 'paper'`, zodat Resultaten zegt dat ze op papier zijn gemaakt. Daarvoor staat `results` in `uses`. Dat werkt enkel in de Schoolwijs-bibliotheek.

## Op Schoolwijs

Het bundelmanifest (`schemaVersion: 2`, id `rekentrainer`) staat in [`app/schoolwijs.json`](app/schoolwijs.json).

| Variant | Vaardigheden en doelen | Instellingen | Mijlpalen |
|---|---|---|---|
| `tafeltrainer` | `tafel-1` t.e.m. `tafel-10` (`lo:l4-2-2-17`) | `skills`, `aantal` (5–30), `voorlezen` | `eerste-tafel-beheerst`, `drie-tafels-beheerst`, `foutloze-vijf` |
| `deeltafels` | `deeltafel-1` t.e.m. `deeltafel-10` (`lo:l4-2-2-17`) | `skills`, `aantal` (5–30), `voorlezen` | `eerste-deeltafel-beheerst`, `drie-deeltafels-beheerst`, `foutloze-vijf` |
| `plus-en-min-tot-20` | `tot-5`, `tot-10`, `tot-20-zonder-brug`, `tot-20-met-brug` (`lo:l4-2-2-16`) | `skills`, `bewerking` (`beide`/`plus`/`min`), `aantal` (5–30), `voorlezen` | `eerste-reeks-tot-20`, `tot-20-beheerst`, `foutloze-vijf` |
| `plus-en-min-tot-100` | `tientallen` (`lo:l4-2-2-22`), `tot-100-zonder-brug`, `tot-100-brug-e`, `tot-100-brug-te` (`lo:l4-2-2-18`) | `skills`, `bewerking` (`beide`/`plus`/`min`), `aantal` (5–30), `voorlezen` | `tientallen-beheerst`, `tot-100-beheerst`, `foutloze-vijf` |
| `tafels-tot-100` | `handige-factoren`, `kwadraten-en-verschil`, `producten-tot-50`, `producten-tot-100` (`so2:doorstroom-sc6-06-03`, `so2:dubbele-sc6-06-03`) | `skills`, `aantal` (5–30), `voorlezen` | `handig-rekenen-beheerst`, `tafels-tot-100-beheerst`, `foutloze-vijf` |

**Fouttypes** (`errorTypes` in het manifest en `sw-keys` in `app/index.html`):

| Code | Betekenis | Variant(en) |
|---|---|---|
| `buurtafel` | één stap ernaast of de buurtafel/-deler | `tafeltrainer`, `deeltafels` |
| `optelling` | opgeteld in plaats van vermenigvuldigd | `tafeltrainer` |
| `aftrekking` | afgetrokken in plaats van gedeeld | `deeltafels` |
| `verkeerd-teken` | `+` en `−` door elkaar gehaald | `plus-en-min-tot-20`, `plus-en-min-tot-100` |
| `een-ernaast` | precies één meer of minder dan de uitkomst | `plus-en-min-tot-20`, `plus-en-min-tot-100` |
| `tientalfout` | precies tien te veel of te weinig | `plus-en-min-tot-100` |
| `brugfout` | fout bij de overgang over het tiental | `plus-en-min-tot-20`, `plus-en-min-tot-100` |
| `grootteorde` | een factor of orde van grootte ernaast | `tafels-tot-100` |
| `tekenfout` | opgeteld in plaats van afgetrokken na het afronden (of omgekeerd) | `tafels-tot-100` |
| `eenhedenfout` | het laatste cijfer klopt niet | `tafels-tot-100` |
| `overdrachtsfout` | laatste cijfer klopt, maar fout in tiental of honderdtal | `tafels-tot-100` |
| `omgewisseld` | de cijfers van het juiste antwoord omgewisseld | lagere-schoolvarianten |
| `andere` | geen gekend patroon | alle varianten |

Past een antwoord bij meer dan één patroon, dan wint het eerste uit de lijst van de variant.

## Code

```
app/index.html                de app: deel 3 bevat de 5 varianten, de rest is de motor van het sjabloon
app/schoolwijs.json           het bundelmanifest (schemaVersion 2)
app/check/personal.js         kiest de sommen per leerling en maakt antwoorden voor Resultaten
app/check/sheet.js            het verbeterblad: de plaats van alles, de code en de PDF
app/check/scan.js             leest een foto: de pagina, de code en de vakjes
app/check/digit-model.js      het model dat één cijfer leest (gemaakt door tools/digit-model/)
app/check/camera.js           leest een stapel bladen met de camera
app/check/demo.js             de verzonnen klas voor wie de app probeert
app/check/ui.js               het scherm voor de leerkracht
app/cover.svg                 cover voor Tafeltrainer
app/cover-deeltafels.svg      cover voor Deeltafels
app/cover-plus-min-20.svg     cover voor Plus en min tot 20
app/cover-plus-min-100.svg    cover voor Plus en min tot 100
app/cover-tafels-100.svg      cover voor Tafels tot 100
tests/                        node --test, op de code van deel 3
tools/                        de controles en de upgrade van de motor, van het sjabloon
docs/glossary.md              de Nederlandse woorden met hun namen in de code
```

`app/index.html` heeft vier delen, zoals het sjabloon: de stijl van Schoolwijs, de lay-out, de leerstof (`EXERCISE`) en de
motor. Pas enkel de leerstof en de eigen stijl (blok 2b) aan. Is iets een verbetering voor elke app, stel het dan voor in
`template-app`.

## Controleren

Je hebt Node 22 of later en Google Chrome nodig.

```sh
node --test                           # de tests van de leerstof
node tools/check_app.mjs app          # check.mjs van Schoolwijs en de test van elk scherm in Chrome
```

Bij elke push controleert en publiceert de workflow in `.github/workflows/schoolwijs.yml` de app. Schoolwijs vertrouwt deze
repository: een nieuwe release gaat meteen live.

## Een nieuwe versie van het sjabloon

```sh
git clone https://github.com/schoolwijs/template-app ../template-app
node tools/upgrade_motor.mjs ../template-app/app app
```

Het script vervangt de motor en de componenten. De leerstof blijft zoals ze was. Draai daarna de controles.

## Licentie

[CC BY-NC 4.0](LICENSE), © Schoolwijs.

`app/check/digit-model.js` leest de cijfers op een verbeterblad. Het is onder meer getraind met
[UCI Pendigits](https://archive.ics.uci.edu/dataset/81) van Alpaydin en Alimoglu en
[Quick, Draw!](https://github.com/googlecreativelab/quickdraw-dataset) van Google, allebei CC BY 4.0. Alle bronnen staan in
[`tools/digit-model/README.md`](tools/digit-model/README.md).

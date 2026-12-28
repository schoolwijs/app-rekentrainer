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

Een vaardigheid is beheerst na drie juiste antwoorden op rij, met minstens acht verschillende sommen juist. Opende de leerling *Toon splitsing*, dan telt het antwoord daar niet voor mee.

Op het digibord (modus `classroom`) staat de som nog groter. De leerkracht toont het antwoord met *Toon antwoord* en gaat
met *Volgende* naar de volgende som. Een getoond antwoord telt niet als antwoord van de klas.
Een leerkracht die de app probeert, kan met **Verkennen** een vaardigheid en een scherm kiezen.

De vier lagere-schoolvarianten (`tafeltrainer`, `deeltafels`, `plus-en-min-tot-20` en `plus-en-min-tot-100`) ondersteunen ook afdrukken op papier:
- **Leerlingzijde**: via de knop *Print drilkaartjes* onder *Start mijn reeks*, op basis van de actief gekozen instellingen.
- **Leerkrachtzijde**: via *Print drilkaartjes* in **Geef een taak**, met de instellingen van de taak. Schoolwijs opent de app dan met het verzoek `print`. De woorden op de knop komen uit `buttons.print` in het manifest.
- **Twee formaten**: dubbelzijdige A4-drilkaartjes (voor- en achterkant horizontaal gespiegeld voor omslaan langs de lange zijde, in 5×9, 4×8 of 3×6) of een A4-invulblad met optionele verbetersleutel. De secundaire variant `tafels-tot-100` heeft geen drilkaartjes.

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

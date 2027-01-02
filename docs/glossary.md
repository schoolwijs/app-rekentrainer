# Glossary

De app en de meeste docs zijn in het Nederlands, de code is in het Engels. De tabellen koppelen elk Nederlands woord aan zijn naam in de code.

Elke term heeft één bron:

- **Van het platform.** De rijen zijn kopieën van `docs/GLOSSARY.md` in `schoolwijs/platform`. Dat is de bron. Wijzig een rij eerst daar, en neem ze dan hier over.
- **Van het sjabloon en van deze app.** Deze termen komen uit `schoolwijs/template-app`, of horen bij deze app. Het platform gebruikt ze niet.

Voeg een rij toe voor elke nieuwe term.

## Van het platform

| Nederlands | Code | Betekenis |
|---|---|---|
| app, minisite | `app` | Een kaart in een bibliotheek: wat een leerkracht als taak geeft en een leerling speelt. Een app draait in een sandbox. Een bundle heeft één app, of één app voor elke variant. |
| bundle | `bundle` | Wat een maker uploadt of een vertrouwde bron uitbrengt: de bestanden en één `schoolwijs.json`. De maker, de bron, de versies en de curatie horen bij de bundle. |
| variant (app), varianten | `variant` | Een app in een bundle met meer dan één app. "De Kaartquiz heeft drie varianten." |
| versie | `version` | Eén upload of release van een bundle. Een versie verandert nooit. |
| maker | `owner` | De leerkracht die de app uploadde. Een app van een vertrouwde bron heeft geen maker. |
| Schoolwijs-bibliotheek | `platformLibrary` | De apps die de platformbeheerders beoordeelden. Elke school kan ze gebruiken. Op de pagina Alle apps staat "Publiek". |
| vaardigheid | `skill` | Wat een app oefent. De beheersing in Resultaten is per vaardigheid. Het label is het leerdoel van de app. In `goals` staan de doelcodes van de onderwijsdoelen die de vaardigheid oefent. De Schoolbibliotheek vindt een app via die doelcodes. |
| fouttype | `errorType` | Een soort fout die een app meldt. Resultaten toont de fouttypes die het vaakst voorkomen. |
| leerbewijs | `evidence` | Wat een app meldt over de antwoorden van een leerling |
| mijlpaal | `milestone` | Een prestatie die een app één keer beloont |
| voorkeuren | `preferences` | Hoe een leerling graag leest en oefent, zoals met grotere letters. |
| gids | `guide` | Wie een leerling zegt wat te doen, of een tip of uitleg geeft. Achter de knop bovenaan antwoordt de gids op vragen over de pagina. Nu is dat de uil. Een app toont de gids met `<sw-guide>`. |
| taak | `assignment` | Een app met instellingen en een einddatum, voor een klas of een deel van de leerlingen. Een leerkracht geeft een taak. Elke leerling maakt de taak één keer. |
| keuze | `choice` | Wat een leerkracht in de app zelf koos bij het geven van een taak |
| speler | `Player` | De pagina van het portaal rond een app die draait |
| verkennen | `explore` | In "Probeer zelf" springt een leerkracht naar een deel van een app, zoals een vaardigheid, een niveau of een uitleg. De app biedt de keuzes aan. Verkennen geeft geen leerbewijs en geen XP. |
| lokale speler | `localPlayer` | De speler op je eigen computer, met een fake API: `npm run local-player`. Daarmee speel je de apps in een map, zonder account, database of upload. |
| bridge | `bridge` | De berichten tussen een app en Schoolwijs |
| digibord | `classroom` | De leerkracht toont een app aan de hele klas. Dat geeft geen XP. |
| leerling | `learner` | |
| leerkracht | `teacher` | |
| gast | `guest` | Speelt zonder account |
| request | `request` | Een vraag aan een app of aan de modules. Aan een app vraagt Schoolwijs groepen op maat, een PDF om af te drukken, om ingevulde bladen na te kijken, of wat de klas oefent. De app start daarvoor in de modus `teacher`, en antwoordt met `sw.reply` of met een PDF (ADR 0030). Het platform of een module vraagt iets aan alle modules, zoals XP voor een antwoord. Daarop komt geen, één of meer antwoorden (ADR 0033). |
| op papier | `paper` | De pagina waar iemand een app iets laat afdrukken, met de knop **Op papier** op de pagina van de app. Een leerkracht en een bezoeker kunnen dat. De filter met dezelfde naam vindt de apps die het kunnen (ADR 0041). |
| drilkaartjes | `cards` | Kaartjes om uit te knippen, met de vraag op de voorkant en het antwoord op de achterkant. Een van de twee soorten op de pagina Op papier (ADR 0041). |
| invulblad | `worksheet` | Een blad om in te vullen, met de oplossingen erbij. Iedereen krijgt hetzelfde, op de pagina Op papier of bij een taak op papier (ADR 0041). |
| blad | `sheet` | Eén bladzijde op papier voor één leerling van een taak, met een blokcode. De app maakt het blad, en leest het terug als de leerling het invulde (ADR 0042). |
| blokcode | `sheetCode` | De zwarte vakjes onderaan een blad, met vier hoeken errond. Schoolwijs leest er de taak uit, en de app vindt er haar oefeningen mee terug (ADR 0042). |
| nakijken | `marking` | Een app leest wat een leerling op een blad schreef, en zegt bij elk antwoord of het juist, fout, leeg of twijfel is. De leerkracht beslist (ADR 0042). |
| klasnummer | `number` | Het nummer van een leerling in de klas, van 1 tot 99 |
| onderwijsdoel | `goal` | Een doel dat de Vlaamse overheid per decreet vastlegt. onderwijsdoelen.be publiceert ze allemaal. |
| doelcode | `goal id` | De set en de blok-id van één doel, zoals `lo:l6-2-1-5`. De officiële code van dat doel is `LO 6 · 2.1.5`. |
| doelencatalogus | `goal catalog` | De onderwijsdoelen die een app in `goals` kan zetten. Schoolwijs publiceert ze op `/doelen/llms.txt`. |
| leerdoel, lesdoel | `skills.*.label` | Wat de leerkracht in één les of lessenreeks wil bereiken. Het komt uit leerplandoelen en is geen wettelijke term. In een app heeft het label van een vaardigheid deze rol. |

## Van het sjabloon en van deze app

| Nederlands | Code | Betekenis |
|---|---|---|
| opgave | `item` | Eén vraag met haar gegevens, zoals `makeItem` ze maakt. `?opgave=` opent een opgave via haar id (`itemFromId`). |
| vraag | `question` | De tekst die de leerling iets vraagt, boven de bediening (`ui.question`). |
| niveau | `level` | Een stap in moeilijkheid binnen een vaardigheid, van 1 tot `levels`. Na drie juiste antwoorden op rij ga je één niveau omhoog, na twee fouten op rij één niveau omlaag. |
| reeks | `series` | De vragen die een leerling in één keer beantwoordt (`startSeries`). De instelling `aantal` bepaalt hoeveel. |
| tip | `hint` | De hulp bij een vraag: na een eerste fout antwoord, of vóór het antwoord als de leerling erom vraagt (`hintBefore`) |
| tweede kans | `swSecondChance` | Na een eerste fout antwoord blijft de vraag staan, met de tip. De leerling antwoordt opnieuw. |
| uitleg | `explanation` | De tekst die zegt waarom een antwoord juist of fout is |
| voorbeeld | `example` | Een uitgewerkt voorbeeld vóór de vragen (`EXERCISE.example`, `showExample`) |
| scherm | `screen` | Eén beeld van de app: `start`, `voorbeeld`, `vraag`, `tip`, `juist`, `feedback`, `uitleg` of `einde`. `?scherm=` opent er een. |
| beeld | `stage` | Het deel van het oefenscherm met de tekening of de scène. Op het startscherm is dat `startPicture`. |
| paneel | `panel` | Het deel van het oefenscherm met de vraag, de bediening en de feedback |
| indeling | `layout` | Hoe het beeld en het paneel op het scherm staan: `naast`, `gestapeld`, `podium` of `eigen` |
| component | `ui` | Een bediening die de motor voor een antwoord bouwt, zoals `ui.choices` of `ui.sort` |
| kaart (in een app) | `card` | Een kaart die een leerling sorteert of invult (`ui.sort`, `ui.fillIn`). Het is niet de loginkaart van het platform. |
| bak | `bin` | Een plaats waar een leerling de kaarten legt in `ui.sort` |
| toeval | `seed` | Een getal dat de willekeurige keuze vastzet, zodat dezelfde vraag terugkomt (`?toeval=`) |
| motor | `ENGINE` | Deel 4 van `app/index.html`. De motor laat het oefenen draaien. `tools/upgrade_motor.mjs` vervangt de motor. |
| sleutels | `sw-keys` | De lijst met sleutels die de code gebruikt. Ze moet gelijk zijn aan de sleutels in `schoolwijs.json`. |
| sjabloon | `template-app` | Deze repository. De meeste apps starten ervan. |
| bibliotheek (map) | `libraries/` | De map met de JavaScript-bestanden van andere makers, zoals three.js. Het is geen bibliotheek met apps, zoals de Schoolwijs-bibliotheek van het platform. |
| pakje | `set` | De drilkaartjes van één leerling, met de naam erop. Krijgt iedereen hetzelfde, dan is er één pakje zonder naam. |
| verbetersleutel | `isKey` | De laatste pagina's van de PDF met invulbladen: de antwoorden, in dezelfde volgorde. |
| dubbelzijdig | `back` | Printen op twee kanten, met *omslaan langs lange zijde*. Zo passen de voorkant en de achterkant van de kaartjes op elkaar. |
| vakje | `box` | De plaats voor één cijfer op een blad |
| twijfel | `unsure` | De app kan een antwoord niet goed genoeg lezen. De leerkracht beslist. |
| moeilijke som | `hard` | Een som die bij een leerling onlangs vaak fout ging. Ze krijgt voorrang op de kaartjes en het blad van die leerling. |

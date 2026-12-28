# Documentonderzoek Oefenen

Oefen met inkt, doordrukken en wijzigingen in documenten. Je bekijkt een getekend document onder zeven soorten licht en opnamen, en elk antwoord wordt meteen nagekeken met uitleg.

*English: practise forensic document examination: compare inks, read indented writing and find alterations, with an answer key for every exercise. Use the English button at the top right.*

![Een schuldbekentenis onder IR-luminescentie: het eerste cijfer van het bedrag is zwart, de rest licht op](docs/wijziging.png)

**Alles is door het programma verzonnen en getekend: namen, bedragen, handschriften en inkten. Er zitten geen echte documenten of zaken in.**

## Gebruiken

1. Download `Document-Examination-Practice.html` bij [Releases](../../releases/latest).
2. Dubbelklik op het bestand. Het opent in je browser.
3. Kies bovenaan *Inkt*, *Doordruk* of *Wijziging*.

Installeren is niet nodig.

## Wat het kan

- **Inkt:** zoek in een kasboek de regels met een andere inkt en kies wat je daaruit mag opschrijven. Soms is er geen verschil.
- **Doordruk:** lees een notitie die alleen als groeven in het vel zit, met strijklicht of ESDA. Leg daarna vier notities over het vel en kies welke past, of geen.
- **Wijziging:** vind het gewijzigde veld in een kwitantie, rekening of schuldbekentenis. Bepaal hoe het is gedaan en wat er eerst stond: cijfer ervoor gezet, cijfer veranderd, weggekrast, chemisch verwijderd of doorgehaald. Soms is er niets gewijzigd of is het niet meer te lezen.
- **Drie niveaus** en **codes:** een code zoals `W1-0000` geeft altijd dezelfde oefening, zodat je die kunt delen.

![Een ESDA-opname met een notitie erover gelegd die niet past](docs/doordruk.png)

![Een kasboek in infrarood: regel 4 is bijna verdwenen](docs/inkt.png)

## Hoe de beelden ontstaan

Elk document bestaat uit lijnen met een inkt, een dikte en een diepte. Elke inkt heeft een kleur, een golflengte waarbij hij in infrarood doorzichtig wordt en een sterkte van luminescentie. Het programma berekent daaruit wat je onder elk licht ziet, dus het antwoord staat vast. De tests lezen de antwoorden terug uit de beelden.

## Waar je op moet letten

- Dit is oefenmateriaal, geen opleiding tot deskundige. Gebruik het niet voor zaken.
- De beelden zijn schematisch. Echte inkten verschillen vaak minder duidelijk en echt papier heeft meer vlekken en vouwen.
- Eigen keuzes: hoe sterk inkten verschillen en hoe vaak er niets te vinden is.
- Niet met een bron gecontroleerd: hoe een chemische radering er in UV uitziet, dat koolstofinkt in infrarood zwart blijft en hoe schrift op het vel zelf er op een ESDA-opname uitziet.
- Niet opgenomen: volgorde van kruisende lijnen, vervangen bladzijden, stempels, drukwerk en vergelijking van handschrift.
- Getest in Chromium, op computerformaat en telefoonformaat. Niet getest in Firefox en Safari, en niet beoordeeld door een deskundige.

## Internet en updates

Alles gebeurt op je eigen apparaat; ook je resultaten blijven daar. Met *Naar mijn voortgang* bij *Uitleg* open je de [voortgangspagina](https://svgbml.github.io/#voortgang) met je totalen achter het `#` in de link; die gaan niet naar een server. De feedbacklink opent een nieuwe melding op GitHub met alleen de tool, versie, browser en taal ingevuld. Het programma kijkt hoogstens één keer per dag bij GitHub of er een nieuwe versie is; uitzetten kan bij *Uitleg*. Met *Bijwerken* vervangt het zichzelf in Chrome en Edge. In andere browsers download je zo het nieuwe bestand.

## Bronnen

- SWGDOC (2013): [Indentation Examinations](https://www.swgdoc.org/documents/SWGDOC%20Standard%20for%20Indentation%20Examinations.pdf), [Writing Ink Comparison](https://www.swgdoc.org/documents/SWGDOC%20Standard%20for%20Test%20Methods%20for%20Forensic%20Writing%20Ink%20Comparison.pdf) en [Altered Documents](https://www.swgdoc.org/documents/SWGDOC%20Standard%20for%20Examination%20of%20Altered%20Documents.pdf)
- NVVB (2023), [Vakbijlage Bureau Documenten](https://www.nvvb.nl/media/filer_public/94/a3/94a3ee9e-70e7-4592-9df3-f8169ebac304/vakbijlage_bureau_documenten_versie_april_2023.pdf), voor de Nederlandse termen
- Radering in strijklicht en doorvallend licht: [onderzoek van een document van Lincoln](https://pmc.ncbi.nlm.nih.gov/articles/PMC8626677)
- Onzichtbaar en doorgehaald schrift: [luminescentie en UV (1991)](https://www.ojp.gov/ncjrs/virtual-library/abstracts/detection-nonvisible-writings-infrared-luminescence-and-ultraviolet), [infrarood (2004)](https://www.ojp.gov/ncjrs/virtual-library/abstracts/comparison-near-infrared-light-photography-and-middle-infrared) (samenvattingen) en [Weeraratna (2024)](https://medwinpublishers.com/IJFSC/application-of-ink-chemistry-to-unveil-document-forgeries.pdf)
- ESDA: [doordruk meerdere vellen diep](https://www.lkouniv.ac.in/site/writereaddata/siteContent/202003241550009315kamyani_vajpayee_Indented_writing.pdf) en [vocht](https://en.wikipedia.org/wiki/Electrostatic_detection_device)

## Voor ontwikkelaars

JavaScript in één HTML-bestand, omdat je er dan zonder installatie mee kunt oefenen, ook op een telefoon. Er zijn geen dependencies. `hand.js` schrijft de handschriften, `sheet.js` tekent het papier onder elk licht, `exercise.js` maakt en scoort de oefeningen en `app.js` is het scherm. De bestanden die met `kit` beginnen komen uit [tool-starter](https://github.com/svgbml/tool-starter).

```
node --test       # tests
node build.js     # maakt dist/Document-Examination-Practice.html
node look.js      # maakt de oefeningen in een browser en bewaart schermafbeeldingen (heeft Playwright nodig)
```

Een wijziging in `hand.js`, `sheet.js` of `exercise.js` kan bestaande codes een andere oefening geven.

Nieuwe versie uitbrengen: verhoog `version` in `tool.js`, schrijf in `notes.md` wat er nieuw is en start bij *Actions* de workflow *Release*. Die maakt de release en zet het programma op de branch `program`, waar de updater kijkt.

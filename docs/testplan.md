# Testplan – website UK158

**Tester:** ____________________  **Datum:** ____________  **Apparaat/browser:** ____________________

Vul bij elke test in: ✅ (gelukt) of ❌ (mislukt), en schrijf bij ❌ wat er misging.

## 1. Layout desktop (scherm breder dan 1024 px)

| # | Test | Verwacht resultaat | ✅/❌ | Opmerking |
|---|---|---|---|---|
| 1.1 | Open de homepage | Header met grote foto bovenaan, rechts knoppen Contact en Inloggen | | |
| 1.2 | Bekijk de pagina | Menu met 5 items over de volle breedte, sidebar A links, sidebar B (advertenties) rechts, footer met copyright onderaan | | |
| 1.2b | Maak het venster 1024 px breed | Alle 5 menu-items passen en zijn aanklikbaar | | |
| 1.3 | Klik op elk menu-item | Andere pagina opent en het menu-item licht op (wit vlak) | | |

## 2. Layout mobiel (telefoon of browser smaller dan 1024 px)

| # | Test | Verwacht resultaat | ✅/❌ | Opmerking |
|---|---|---|---|---|
| 2.1 | Open de site op mobiel | Geen header en geen footer; het menu staat ingeklapt bovenaan | | |
| 2.2 | Tik op het menu-icoon (☰) | Het menu klapt open met 5 items en de knoppen Contact/Inloggen | | |
| 2.3 | Scrol naar beneden | "Over de UK158" (sidebar A) staat onder de content; geen advertenties | | |
| 2.4 | Scrol horizontaal | De pagina schuift niet opzij | | |

## 3. Interactie

| # | Test | Verwacht resultaat | ✅/❌ | Opmerking |
|---|---|---|---|---|
| 3.1 | Klik op "Contact" | Een dialog met het contactformulier opent | | |
| 3.2 | Klik op "Versturen" met lege velden | Het formulier wordt niet verstuurd en bij elk leeg veld staat een melding in het Nederlands | | |
| 3.3 | Vul alles in en klik op "Versturen" | De dialog sluit en er verschijnt onderin een snackbar "Gelukt, bedankt …" | | |
| 3.4 | Druk op Esc of klik naast de dialog | De dialog sluit | | |
| 3.5 | Klik op een afbeelding | De afbeelding wordt groot getoond; met de pijltjes ga je naar de volgende; met Esc of een klik sluit hij weer | | |
| 3.6 | Ga met de muis op een onderstreept woord staan (bijv. "kotter") | Er verschijnt een tekstballon met uitleg | | |
| 3.7 | Ga met de muis op knoppen en kaarten staan | Hover-effect (kleur of beweging) | | |
| 3.8 | Klik op "Inloggen", vul een naam en wachtwoord in | Snackbar "Welkom aan boord, [naam]"; rechts in de header staat "Ingelogd als [naam]" | | |
| 3.9 | Klik in de inlog-dialog op "Wachtwoord vergeten?" | De dialog wisselt naar "Wachtwoord vergeten"; "Terug" gaat terug | | |
| 3.10 | Scrol op Geschiedenis/Vismethodes/Verwerking helemaal naar beneden en wacht 2 seconden | De popup "Wil je meer informatie?" verschijnt (één keer per bezoek) | | |
| 3.11 | Kies in die popup "contact opnemen" | Het contactformulier opent | | |
| 3.12 | Kies in die popup "Lees verder" | De volgende pagina opent | | |
| 3.13 | Klik op Vismethodes op de tabs | De inhoud wisselt naar de gekozen methode | | |
| 3.14 | Klik op SEO op een kenmerk | Het kenmerk klapt open met uitleg | | |

## 4. SEO

| # | Test | Verwacht resultaat | ✅/❌ | Opmerking |
|---|---|---|---|---|
| 4.1 | Bekijk de tab-titel op elke pagina | Elke pagina heeft een eigen titel | | |
| 4.2 | Rechtermuisknop → Paginabron weergeven | `meta description`, `og:`-tags en `canonical` zijn aanwezig | | |
| 4.3 | Open `/sitemap.xml` en `/robots.txt` | Beide bestanden bestaan | | |
| 4.4 | Lighthouse (Chrome DevTools) → SEO | Score ≥ 90 | | |
| 4.5 | Lighthouse → Accessibility | Score ≥ 90 | | |

## Conclusie / verbeterpunten

_____________________________________________________________________

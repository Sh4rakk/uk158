# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, equally important:

- **The teacher ("klant") of the Keuzedeel Frontend Development (K0722).** Walks through the site on desktop and mobile during the delivery talk and checks technique, responsiveness, layout, interaction and SEO against the assignment.
- **Real visitors of the UK158:** family, people from Urk and anyone interested in the ship or in fishing. They want to see the ship and understand its history and how the work on board is done.

## Product Purpose

A Dutch-language, static website that informs visitors about the UK158, a fishing cutter from Urk: how life and work on board go, its history, and news. It is a redesign of an older Mobirise site. Success means it meets the assignment and is good enough to go live afterwards.

## Positioning

The story of one real ship and one family (Van Urk) since 1912, shown with their own photographs: every UK158 from the wooden botter to the present green cutter, and the catch followed step by step on board.

## Operating Context

- Presented in an oral delivery, where the code, the technical choices and the applied SEO are explained.
- Sent to the teacher as a ZIP, and intended to run on GitHub Pages.
- Tested with `docs/testplan.md`, preferably by someone else.

## Capabilities and Constraints

Required by the assignment; design work must keep these:

- **Five pages and menu items:** Home, Geschiedenis, Vismethodes, Verwerking aan boord, SEO. The active item is highlighted.
- **Desktop layout:** full-width header with the logged-in name on the right; below it sidebar A (general information) on the left, the menu above the content in the middle with its items spread across the width, sidebar B (advertising icons) on the right; full-width footer with copyright text.
- **Mobile layout:** no header; menu at the top, preferably collapsed; then content; then sidebar A. Sidebar B and the footer are not shown.
- **SEO page:** the author's ten most important SEO characteristics, at least five of them applied on the site.
- **Technique:** a JS frontend framework, a CSS framework, SASS for extra points, data from JSON files. No backend. Chosen: Alpine.js, Tailwind, SASS, Vite.

Promised in the approved concept:

- Contact form in a dialog, opened with "Contact", followed by a snackbar.
- Images that enlarge on click.
- Hover effects on buttons, and short explanations on hover for words in the text.
- A popup at the end of an informative page asking whether the visitor wants more information, leading to the contact form or another page.

Login and forgotten password are visual only and do not need to work.

## Brand Commitments

- Name: UK158. The present ship is the Willem Jacob.
- Language: Dutch.
- Original logo: a ship silhouette above "UK158".
- **Colour: green and white, after the ship itself** (owner's wish, 2026-12-14). Applied: hull green #0b5a1c, white, pale green #edf4ec.

## Evidence on Hand

- `public/img/`: photographs of all seven ships, the new generation, the fishing methods and ten steps of the work on board. Most are only 627 px wide; `uk158-haven.webp` is 1200 px.
- History, owners, periods and the description of the work come from the old site (branch `gh-pages`).
- The harbour photo is by Danny Tax and the pulse-fishing infographic is from Wageningen University & Research. Permission for either is not confirmed.
- **Made up, confirmed by the owner:** the news items in `src/data/home.json` and the advertisements in `src/data/site.json`. Never present them as fact on the live site; do not invent further news, offers, quotes or figures.

## Product Principles

1. The real ship and the real photographs do the talking.
2. The assignment's layout is fixed; quality comes from what happens inside it.
3. Every interaction helps a visitor understand or ask something; none is there only to tick a box.
4. Explain fishing terms where they appear, for people who have never been on board.
5. State only what is known to be true.

## Accessibility & Inclusion

The testplan expects a Lighthouse accessibility score of at least 90. Explanations shown on hover must also be reachable by keyboard and touch.

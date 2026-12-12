# girlymags 💗

a little library of the teen magazines i grew up reading.

i went looking for old issues of Tiger Beat and J-14 and ended up building a whole bookshelf for them lol

like yes, i want the JB interview. i also want the quiz about what my cell phone says about me, the lip gloss ads and the giant 1D poster i’d have to find room for on my wall.

so you can pull a magazine off the shelf, flip through it, zoom in on the tiny print and save your favourites. and yes, the posters open across both pages.

## where i’d start

- **Seventeen, May 2012** — go straight to pages 18–19 for the Justin Bieber poster.
- **Teen Vogue, September 2013** — the One Direction cover story. obviously.
- **M, May 2010** — this one literally opens with the cell phone quiz right after Justin’s pinup.

## what’s on the shelf

i’ve tracked down pages from 43 different issues so far. the 44th pick is a girlymags photo special i put together using photos from Teen Vogue’s 1D shoot.

some are full issues and some are just the pages i could find. the little **Excerpt** tab means it’s a shorter feature. if anyone has the rest of **Sugar, April 2011**, i’m still looking for the pages after Harry’s interview.

you can find the [source list](public/originals.csv) and [notes on the latest 23 issues](public/issue-audit.csv) in Help. a huge thank you to everyone who took the time to scan these and put them online.

## run it locally

you’ll need Node.js 24 and npm.

```sh
npm ci
npm run dev
```

open the link Vite prints in your terminal. to try a specific issue, add `/?issue=seventeen&page=18` or `/?issue=teen-vogue-sep13` to that address.

use `npm run build` and `npm run preview` to check the production build. `python3 tests/catalogue.py` checks the catalogue, image references and two-page spreads.

## a quick note on the scans

the live reader fetches scans on demand and caches smaller copies on Vercel. if that fails it tries the original host directly. some pages can load slowly or disappear if a link changes. the scans and photos belong to their respective publishers and creators. please check permissions before reposting anything.

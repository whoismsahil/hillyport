# Portfolio

A static site: HTML, CSS and plain JavaScript. No framework and nothing to install.

## Folders

- `public/` is the website. Vercel serves this folder.
  - `css/`, `js/`, `fonts/`, `assets/`, `images/` are edited directly.
  - `index.html`, `playground.html` and `about.html` are generated, so edit `src/build.py` instead.
  - the four case study pages are edited directly.
- `src/` has `build.py`, which makes the pages and keeps the shared top bar and footer in step.

## Work on it

```bash
python3 src/build.py
```

```bash
python3 -m http.server 4173 --directory public
```

Run the build after changing anything in `src/`, `css/` or `js/`, and commit the result.

## Publish

Push to GitHub and import the repository in Vercel. `vercel.json` already points it at `public/`, with no build step.

Fonts are Alegreya, DM Mono, Stint Ultra Condensed and Xanh Mono, under the SIL Open Font License.

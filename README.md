# Mes premières vacances en Italie

Personal photo album of a three-week camping trip across Italy in 2003
(Cinque Terre, Florence, Pisa, Lucca, Rome, Vatican, Pompeii, Capri, Sorrento,
Vesuvius, Assisi, Venice, Verona), originally published on Wanadoo personal
pages and remastered as a static HTML5/CSS/JS site.

## Project structure

```
italie/
├── index.html          # Home: hero photo, destination cards, link to the diary
├── <destination>.html  # 13 destination pages (cinque-terre, florence, … verone)
├── recit.html          # Day-by-day diary of the trip (emploi du temps)
├── css/style.css       # Stylesheet (responsive, yellow 2003 theme kept)
├── js/lightbox.js      # Dependency-free accessible lightbox with responsive photos
├── images/             # Thumbnails (images/N.jpg)
├── big/                # Full-size photos (big/N.jpg)
├── archive/            # 2003 HTML 4.01 site, with tracking disabled
├── tests/              # Static site audits and lightbox interaction tests
└── .github/workflows/  # CI running the same checks
```

Each destination page shows its photos with their original French captions in a
masonry gallery; clicking a photo opens it full-size in the lightbox. Sorrente
has no photos (visited in the evening) and keeps its original text note.

Photo links open the full-size JPEG directly when JavaScript is unavailable.
With JavaScript, the lightbox provides keyboard navigation, focus management,
screen-reader announcements, and a choice between the existing thumbnail and
full-size sources based on the display size.

## View locally

Any static file server works, for example:

```bash
python -m http.server 8000
# then open http://localhost:8000/index.html
```

Opening `index.html` directly from disk also works (no build step, no
dependencies).

## Checks

The checks use only Python and Node built-ins; no packages are required:

```bash
node --check js/lightbox.js
python3 -m unittest discover -s tests -v
node --test tests/lightbox.test.js
```

The Python suite audits local references, image dimensions, navigation
semantics, responsive sources, and script inclusion. The Node suite executes
the lightbox against a small DOM fixture to verify mouse and keyboard
interaction, focus management, announcements, and responsive image updates.
GitHub Actions runs the same commands for every push and pull request.

## The 2003 original

The original site (HTML 4.01, table layout, iso-8859-1) lives in `archive/`.
Every page of the new site links to it via the "Site original de 2003" badge.
Internal asset paths in the archive were adjusted (`../images/`, `../big/`) so
it still renders from its new location. The legacy analytics tracker and old
email address have been removed from the published archive.

## Credits

Photos, captions and diary text: wakaziva, 2003.

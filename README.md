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
├── js/lightbox.js      # Dependency-free lightbox (click a photo; Esc/arrows to navigate)
├── images/             # Thumbnails (images/N.jpg)
├── big/                # Full-size photos (big/N.jpg)
└── archive/            # Original 2003 HTML 4.01 site, preserved as published
```

Each destination page shows its photos with their original French captions in a
masonry gallery; clicking a photo opens it full-size in the lightbox. Sorrente
has no photos (visited in the evening) and keeps its original text note.

## View locally

Any static file server works, for example:

```bash
python -m http.server 8000
# then open http://localhost:8000/index.html
```

Opening `index.html` directly from disk also works (no build step, no
dependencies).

## The 2003 original

The untouched original site (HTML 4.01, table layout, iso-8859-1) lives in
`archive/`. Every page of the new site links to it via the "Site original de
2003" badge. Internal asset paths in the archive were adjusted (`../images/`,
`../big/`) so it still renders from its new location; its external links
(link-exchange banner, old email, analytics tracker) are intentionally left
as they were.

## Credits

Photos, captions and diary text: wakaziva, 2003.

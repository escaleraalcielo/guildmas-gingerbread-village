# Crumb Hollow

A tiny interactive gingerbread village for the Guildmas challenge.

## Visit

Open `index.html`, or serve the folder:

```bash
python guildmas_village.py
```

Then visit http://127.0.0.1:8000.

For the installable local server:

```bash
python -m pip install .
guildmas-village --port 8000
```

## Explore

- Choose one of six icing-covered houses.
- Switch between night and day, snow and clear skies, and candy lights.
- Play a six-pair candy matching game. Every pair brings a little more light to the village.
- Read photography credits in `assets/CREDITS.md`.

## How it was built

The page shell, layout, accessibility, integration, and review were handled by the main agent. Parallel agents built the canvas scene renderer, the candy game, and sourced the bakery photographs. The result is one static website with no runtime JavaScript dependencies.

## Files

- `index.html` — page content and semantic structure
- `styles.css` — responsive art direction and motion
- `scene.js` — canvas village renderer
- `game.js` — candy matching game
- `village.js` — controls and integration
- `guildmas_village.py` — optional local server
- `assets/` — photographs and credits

The photographs are licensed as described in `assets/CREDITS.md`. Everything else in the village is drawn in code.

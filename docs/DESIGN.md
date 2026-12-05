# Design review

Direction: **The page is the object**, seed `1275390618`. The physical artefact is a gingerbread bakery invitation: warm paper, an oven seal, icing-like scallops, and a village scene presented as the main object. The palette keeps the dealt burgundy/bubblegum direction while substituting gingerbread brown, frosting, and evergreen where the subject demands it.

Idea: **the gingerbread village becomes an explorable midnight diorama**. The live thing is choosing a doorstep, changing night/snow/candy lighting, and lighting houses through a matching game.

## ROUND 1

Seen in one second: a large gingerbread title and a dark, warm invitation-like page.
Idea (one sentence): a gingerbread village becomes a midnight diorama.
Live thing: house and weather controls plus candy matching.
Layout words by section: hero=split invitation / village=full-width diorama / gallery=photo mosaic / game=split panel / making=editorial columns / footer=postcard.

Scores: design 7 · usability 6 · creativity 8 · content 7 → overall **6.9**.
Caps applied: game initialization and observer failures capped usability.

Top three problems:
1. The game did not initialize because integration called a nonexistent method.
2. Lazy images and observer-driven opacity could leave content blank.
3. Phone canvas letterboxed the full landscape scene.

## ROUND 2

Seen in one second: the title, oven seal, and clear entrance action.
Idea (one sentence): unchanged.
Live thing: unchanged.
Layout words by section: unchanged.

Scores: design 8 · usability 8 · creativity 8 · content 8 → overall **8.0**.
Caps applied: none after fixes.

Top three problems:
1. The oven seal overlapped the last headline word on phones.
2. The footer scallop shape was too geometric.
3. Game matches needed to synchronize the house buttons and Candy lights control.

## ROUND 3 (final)

Seen in one second: a warm, specific gingerbread invitation with the village waiting below.
Idea (one sentence): unchanged.
Live thing: all controls and the six-pair game.
Layout words by section: unchanged.

Scores: design 8 · usability 8.5 · creativity 8 · content 8 → overall **8.1**.
Caps applied: none.

Remaining limitations: no video is used because a stock clip would weaken the handmade subject; the site uses ten measured type sizes rather than the preferred five; some secondary text is muted. These are accepted deliberately for the invitation aesthetic and control hierarchy.

## Validation

- JavaScript syntax checks passed for `scene.js`, `game.js`, and `village.js`.
- Six scene unit tests passed.
- Source lint passed with zero banned patterns.
- Real-browser checks covered scene startup, all six houses, night/snow/candy controls, gallery loading, game initialization, matching, restart, keyboard behavior, and synchronized focus.
- Responsive inspector: zero failures at 1440, 768, and 390 pixels.
- Final screenshots were reviewed after the last visual change.

## Photography

All four photographs are real, openly licensed works from Wikimedia Commons. Full titles, creators, licences, and source URLs are in `assets/CREDITS.md`. No stock mountain imagery is used.

- “Gingerbread House 2025” — Louis174936, CC BY-SA 4.0.
- “Decorated sugar cookies 2” — Julie Anne Workman, CC BY-SA 3.0.
- “Candy-Cane-Classic” — Evan-Amos, public domain.
- “A view of a bakery in Berlin, Germany” — Chemipanda, CC0.

The village itself is drawn in code and does not stand in for a real place.

# My Card Is Better Than Your Card! Companion: card crafter

A card crafter for **My Card Is Better Than Your Card!** that rebuilds the game's own card: pick a card base, add
stickers from the sticker book, and read the card exactly as the game would print it. Stickers of the same kind merge
into one effect line whose numbers grow with copies (Holographic copies count twice), lines fire top to bottom in the
order you set, the candy badge shows the card's cost, and keyword bubbles explain the terms. Tap a line for its
stickers (finish per copy, remove, fire earlier / later), notes where the game's text and code disagree, star value
and what it hatches into. Links between stickers on the card come from the synergy graph. Static HTML/CSS/JS; the
card is saved in the URL (`#c=`) and localStorage.

## Build
```sh
python tools/build_data.py --strict    # ../_mcb_extract/data/app + game art -> data/data.js + assets/ (+ cache-bust stamp)
```
Needs Pillow and the workspace kit (`../tools/app/assets.py`, `stamp_cache.py`). The extract's app data is built
there first: `../_mcb_extract/tools/build_graph.cmd`. Preview: `python ../tools/app/shot.py . out.png`. Commits run
`.githooks/pre-commit` (`git config core.hooksPath .githooks` once per clone), which re-stamps `?v=` tokens.

## Layout
```
index.html  styles.css  app.js     # the app (app.js holds FEATURES)
data/data.js                       # GENERATED: window.MCB
data/provenance.json               # GENERATED: shipped asset -> source file in the extract
assets/{stickers,icons,card,ui,fonts}/   # GENERATED from game files
tools/build_data.py
```

## Fidelity (where each piece comes from)
Card scene `Core/Tooltip/Card.tscn` and its colour variants: 9-slice frame layers, sticker window, 295 px effect
lines (face + 5 px lip per card colour), candy badge (1-5 candies, then candy x N), Gold / Holo line rims, keyword
tooltip and buttons, Grandstander font. Numbers and sources: `_mcb_extract/code/procedural/08_ui_survey.md`. Effect
text is the game's own translation template filled from each sticker script's `GetDescription` for 1-8 copies; cost
follows `Card.UpdateCardCost` without in-battle modifiers.

Sticker and toy names do not exist in the game; names here are built from the code ids (`name_source` in the data).

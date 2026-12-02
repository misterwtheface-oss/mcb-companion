# My Card Is Better Than Your Card! Companion: build prep and synergies

A companion for **My Card Is Better Than Your Card!** for preparing a run: pick a starter deck and see its blurb,
card stack, toy and full deck; browse the sticker book by category and open any sticker for its effect, when it can
drop (rarity, run stage, unlock) and its synergies (what it feeds, what feeds it, what it works against, from the
synergy graph); browse toys; and look up every daily activity's odds and every opponent's deck by difficulty and day
(daily and super battles, week bosses, tournament, challenge bosses). The card crafter rebuilds the game's card to
test a combination. Static HTML/CSS/JS; hash routes, crafter card in the URL (`#/craft/...`) and localStorage.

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
data/decks.js                      # GENERATED: window.MCB_DECKS (all deck lists, loaded on demand)
data/provenance.json               # GENERATED: shipped asset -> source file in the extract
assets/{stickers,toys,icons,card,ui,starter,portraits,events,fonts}/   # GENERATED from game files
tools/build_data.py
```

## Fidelity (where each piece comes from)
Card scene `Core/Tooltip/Card.tscn` and its colour variants: 9-slice frame layers, sticker window, 295 px effect
lines (face + 5 px lip per card colour), candy badge (1-5 candies, then candy x N), Gold / Holo line rims, keyword
tooltip and buttons, Grandstander font. Numbers and sources: `_mcb_extract/code/procedural/08_ui_survey.md`. Effect
text is the game's own translation template filled from each sticker script's `GetDescription` for 1-8 copies; cost
follows `Card.UpdateCardCost` without in-battle modifiers.

Sticker and toy names do not exist in the game; names here are built from the code ids (`name_source` in the data).

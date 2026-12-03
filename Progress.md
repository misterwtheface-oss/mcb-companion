# MCB Companion — progress

Target (revised by the user 2026-12-01): a **build-prep and info app**. The synergy mapping is the main goal; the card
crafter (BYO card) stays as one tool to test synergies. Live on GitHub Pages (misterwtheface-oss/mcb-companion).
Screens: Decks (landing: starter decks) · Stickers (book + synergies) · Toys · Battles (activities, daily / super
battles, week bosses, challenge bosses, with deck lists) · Craft.

## Done
- 2026-12-01: v1 card crafter: card bases (Blue, Purple, Teal, Green, Orange, Holo), sticker book (search, rarity,
  category), merged effect lines with copy-scaled text (1-8), finishes per copy (Holo counts twice, Gold rim + runs
  twice note, Worn +1 cost), candy badge, fire order, keyword bubbles, code-vs-text notes, star value, hatch target,
  links between stickers on the card. Saved in URL + localStorage.
- 2026-12-01: v2 build prep. Landing = 14 starter decks in the game's icon grid (StarterPackIcon scenes); selecting
  one shows the game's notepad blurb (+ cards / toy / coins / unlock on the ruled lines), the card stack with the
  deck's first two cards and the toy in front (StarterPack.tscn layout), then the full deck (identical cards grouped
  xN, Craft button per card) and the links inside the deck. Sticker book: one scrolling category tab row with
  readable names (High Fever, Fantasy ...) + a rarity switch, no chip cloud. Sticker sheet: effect text by copies,
  "When it shows up" (rarity odds per difficulty, run stages, drop weight, unlock), Feeds / Fed by grouped by channel
  (stickers and toys, specific channels first, big ones folded at 12), works against. "When stickers drop" sheet
  (rarity table, run-stage days per run length, droppable counts, how a roll works). Toys list + sheet (text,
  unlock, starter of, carried by, synergies). Battles: activity odds per slot by day, opponents by section with
  portrait, unlock, difficulty and day switch, toys, fav cap, deck. Routes: `#/decks/<id>`, `#/stickers`, `#/toys`,
  `#/battles/<tab>`, `#/battles/opp/<id>/<R|N|H><day>`, `#/craft/<card>` (old `#c=` links still open the crafter).
- 2026-12-01: art variants merged: Bug 1-4, Candy 1-3, Clue 1-3 (same script, identical rows apart from art) are one
  sticker in the book, synergy lists and drop counts; the sheet shows the art versions. Cards keep each sticker's own
  art. Other numbered pairs (Bug Fish 2, Star 1/2 ...) have different effects and stay separate.
- 2026-12-01: star values in plain words per kind (every play / average / when a condition holds / not from playing);
  position-dependent stickers (Goal stickers, Knight ...) show average stars per number of lines above or below
  instead of one best-spot number.
- 2026-12-01: hidden-effect tooltips: 103 tooltips on 87 stickers in the game's keyword-tooltip style (yellow title,
  game wording and icons, "from the code" tag) for what the effect text hides (goal chance per line, triangular
  growth, tokens counted from every side, copy scaling the text gets wrong, hidden conditions). Shown on the sticker
  sheet and under the crafted card. Source: ../_mcb_extract/data/sticker_tips.json (code-cited).
- 2026-12-01: goal pass: every goal sticker now carries its chance drop per line (8 more tooltips, incl. Monster
  Truck's two rolls and Foam Hand / Football Hat's Hold bonus that never resets). 111 tooltips on 95 stickers.
- 2026-12-01: sticker search: accents folded (pinata finds Piñata), icons and keywords read as words ("gain 6
  candy" hits `6[icon=candy]`), every copy level's text and the hidden-effect tooltips searched, `{0}` placeholders in
  template-only effects (Ice Cube, Snail, Cow ...) match any number. All words must hit one line; exact phrase hits
  are listed first.
- 2026-12-01: Packs page (`#/packs`): the 19 booster packs in their game art with the game's title (white on the
  pack's outline colour, gold outer ring from BoosterPack_Product.tscn). Pack sheet: rarity, price, unlock, guaranteed
  special (90% Holo / 10% Gold); contents with a chance per sticker slot: Animal / Hat / Bird from their fixed
  weights, theme packs by difficulty and run stage (forced-theme weights, booster exclusions, rarity drop-down;
  assumes the sticker's other themes are not your main ones); Play and Collectors described. Where to get it:
  store shelf, pack picks share, claw machine, the story options that give it. Sticker sheet lists its packs and
  any "never in this theme pack" exclusion.
- 2026-12-01: pack sheets: shared difficulty + "your deck's top themes" picker (up to 3). Animal / Hat / Bird apply
  the favourite-theme boost (x5.4-10 Relaxed, x2.7-5 Normal, x1.5-2 Hard; shown at every starter unlocked) and say
  that difficulty and run stage change nothing else. Theme packs pick bosses ever beaten (run length is profile progress: 1 week, 2 after any week 1 boss win, 3 after
  any week 2 boss win, Achievements.cs:153-164) + day (W2 D2 ...) and
  show the stage it falls in (day / last day, RunInfo.cs:41-56); picked themes act as main themes in the weight.
  The "When stickers drop" stage table now uses the same stage rule.

- 2026-12-02: sticker book filters are drop-downs (book page, category, rarity) and "When stickers drop" is a "?"
  button; starter deck previews have no Craft buttons (opponent decks keep theirs). Packs are the game's own drawing
  (Godot render of each pack scene: gold title letters, holo ring, shadow, "Guaranteed special sticker"), replacing the
  CSS title. Stickers follow the game's collection book order; picking a book page shows the page as in the game, with
  matching stickers on their spots and the rest as the page's silhouettes (pans sideways on a phone).
- 2026-12-02: installable app + offline. manifest.webmanifest + icons (the game's title logo, MyCard_Logo.png, on the app's dark purple; built by tools/build_data.py), sw.js (network-first page, cache-first art; the whole app, ~800 files / 14 MB, is fetched in the background after the first online visit, so it then works with no connection). Install: Android Chrome menu > Install app / Add to Home screen; iPhone Safari Share > Add to Home Screen; desktop Chrome/Edge install icon in the address bar. Check: node ../tools/app/pwa_check.mjs . (installable + every main page offline).
- 2026-12-02: token tooltips: each effect line now shows the game's second text box (GetCardSubDescription, mostly the
  token's own tooltip, e.g. Carrot -> CarrotCounter: Grow, Combo, Harvest) with its badge icon, on cards and sticker
  sheets: 176 stickers, all resolved with Counters.dat numbers (`sub_text` in ../_mcb_extract/data/app/stickers.json).
  Keyword lists handed over to a token class are followed (Carrot, Apple, Spider ... 22 stickers gained keywords).
  Toys: keyword tooltips (25 toys, were not shown at all) and their second box (GetSubLabel, 14 toys).
- 2026-12-02: Category overlap sheet (grid button next to "?" in the sticker book): stickers in both categories,
  yellow diagonal = category size, strength = share of the largest pair; tap a number for the stickers.
- 2026-12-02: token group badges: an effect line (cards, sticker sheet, toy text) that produces a token from a group
  the game tests as one shows that group's generic icon in a blue corner badge: leaf = plants (14 tokens), fruit,
  shield category, snake. From the code's produces rows (`makes_groups` in the extract's data/app, icon per group
  cited from a game text that reads the group); hidden when the line's text already shows the icon (Snake, Fruit
  Skewer). 70 stickers + 7 toys before that filter. Cogs have no generic icon in the game, so no badge.
- 2026-12-02: fuzzy sticker search: names are built from code ids, so name and category words also match loosely:
  typos (1 edit for 4-7 letters, 2 for 8+, neighbour swaps count once, also against the start of a word), spacing
  (lady bug / ladybug, t rex / trex, mollamolla) and plurals. Ranking: phrase > all words in one line or the exact
  name without spaces > loose hits.
- 2026-12-02: art names in search: 424 stickers carry search-only names for what the picture shows (tortoise /
  turtle -> Shell, party hat -> Squirrel, ice cream -> Sugar Glider, sunfish -> Mola Mola, tyrannosaur -> T-Rex).
  Many game ids no longer match their art (Snowman is a rabbit), so the id-built names mislead; shown names are
  unchanged. Source: the extract's data/sticker_aliases.json (`al` in data.js); they rank like the name.
- 2026-12-03: art names, second pass: two independent reviewers per sticker (6 groups x 2, contact sheets from the
  extract's tools/alias_sheets.py, merged by tools/alias_merge.py) added 3049 names (1715 proposed by both) to 477
  stickers, incl. the 54 that had none. Art versions (Bug 1-4, Candy, Clue) now pool their names onto the listed
  sticker, so "ladybug" / "dragonfly" find Bug.

## Open
- Drag to reorder lines on the card (game: drag a line); now via Fire earlier / later in the line's sheet.
- Sticker placement: the game scatters stickers at random spots; the app shares the window evenly.
- In-battle cost modifiers (Hot Cocoa, Chef's Hat, Bow / Neck Tie, Robot M / N, Day / Night, Candy Tax) not applied.
- 6 sticker texts and 6 toy texts show the game's blanks ({0}{1}: FishingRod, IceCube, NiceDrink, Popsicle, Snail,
  Cow; Telescope, KnightHelmet, ShyPetTurtle, Goal, BlockStack, BoxingToy).
- Generic channels (Stars, Fever) link most stickers to each other; a "strength" or relevance rank for links would
  make the synergy lists sharper (graph work in the extract, synergy-graph skill).
- Starter deck names are the icon themes (the game shows no deck name).
- Synergy lists: producer / consumer fix parked for its own session (hand-off in ../_mcb_extract/CONTEXT_MAP.md
  § Next session): ~1 in 5 links point the wrong way or are duplicates; "needs N" and "spends" read as "more is better".
- Story events (Mall, Daytrip ...) listed as one row; their options are not broken out yet.

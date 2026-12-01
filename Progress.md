# MCB Companion — progress

Target: a card crafter that rebuilds the game's card editor at high fidelity (user decision 2026-12-01), live on
GitHub Pages (misterwtheface-oss/mcb-companion).

## Done
- 2026-12-01: v1 card crafter: card bases (Blue, Purple, Teal, Green, Orange, Holo), sticker book (search, rarity,
  category), merged effect lines with copy-scaled text (1-8), finishes per copy (Holo counts twice, Gold rim + runs
  twice note, Worn +1 cost), candy badge, fire order, keyword bubbles, code-vs-text notes, star value, hatch target,
  links between stickers on the card. Saved in URL + localStorage.

## Open
- Drag to reorder lines on the card (game: drag a line); now via Fire earlier / later in the line's detail.
- Toys and opponents screens (data ready in ../_mcb_extract/data/app/: toys, opponents, decks, packs).
- Sticker placement: the game scatters stickers at random spots; the app shares the window evenly.
- In-battle cost modifiers (Hot Cocoa, Chef's Hat, Bow / Neck Tie, Robot M / N, Day / Night, Candy Tax) not applied.
- 6 sticker texts show the game's blanks (FishingRod, IceCube, NiceDrink, Popsicle, Snail, Cow).
- Category chips show the game's internal theme ids (hfever, lfever ...).

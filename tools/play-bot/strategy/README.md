# Faction strategy advice for Play bots

One file per faction, named after it (`fremen.md`, `bene-gesserit.md`). `strategy.ts` matches a file to the faction's table name,
puts the whole file in the bot's opening (sent once a game) and repeats the section for the current phase in each wake.

Sections: `## General`, `## Setup`, then one per phase as the table names it: `## Storm`, `## Spice Blow`, `## CHOAM Charity`,
`## Bidding`, `## Revival`, `## Shipment and Movement`, `## Battle`, `## Spice Collection`, `## Mentat Pause`. Leave out a phase
with nothing to say.

These are first drafts: Norbert's tips (marked) plus common base-game strategy. Edit freely; a homebrew faction gets its own file.
`PLAY_BOT_STRATEGY=off` runs the bots without advice, to compare.

[![make.fun · news-image-20261127](https://make.fun/badge/news-image-20261127.svg)](https://make.fun/bounty/news-image-20261127?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)
[![rank](https://make.fun/badge/news-image-20261127/sriwedari577/news-image-20261127/rank.svg)](https://make.fun/bounty/news-image-20261127/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)
[![reward](https://make.fun/badge/news-image-20261127/sriwedari577/news-image-20261127/reward.svg)](https://make.fun/bounty/news-image-20261127?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)

# One day in the news — Friday 27 November 2026

A single 1024×1024 broadsheet image of the day's news: 24 stories, every
one of which happened, or was first reported, on 27 November 2026 in at
least one time zone. Three lead stories (the Kuwait drone attack, the
New Zealand final election count, and the Gukesh–Sindarov world chess
draw), seven cards, and a numbered "Also on" list of fourteen, with a DATE
CHECK strip and a UTC timeline strip.
The image names the date visibly in the masthead. Research notes, with a
source and date hook for every story and the misdated items that were
dropped (Lille–Bayern, 25 November; the Planet X2 study, 23 November;
the Macy's postponement decision, 25 November; the Bangladesh Speaker's
1971 remarks, 25 November; the GST notification, 25 November; and an
undated China-drones analysis), were kept out of this repository. A
reviser pass on 27 November replaced those last four with two verified
overnight items (the EU budget talks stalling; a Kenyan court halting
work on a US-backed Ebola facility). A fixer pass on 27 November then
removed the UK-migration hero, the PMLA-bench and Anand Mohan cards, and
the Kenya-court and Gaza also-on items, all first published on 26 November
in every time zone (the UK-migration ONS figures at 10:21Z on 26 November;
both Indian judgments dated 26 November; the Kenya ruling on a 26 November
Reuters wire; no evidenced 27-November hook for the Gaza item), promoting
the verified 27-November Reuters New Zealand final-count story to lead
hero. The image now carries 24 stories.

## How it is made

`main.ts` is the whole program — Node.js standard library only, no network,
no dependencies. It contains a hand-rolled PNG encoder (filter 0, zlib
deflate), a 5×7 bitmap font drawn in code, and the full page layout drawn
from rectangles and text. The output is deterministic: repeated runs
produce a byte-identical PNG.

## How to run

```sh
node main.ts
```

Requires a Node.js version with type stripping (Node 22.6+; built with
Node 24). The PNG is written to `$MAKEFUN_OUTPUT_DIR`, or to
`/output/entry.png` when that variable is unset.

## License

MIT — see `LICENSE`.

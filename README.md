[![make.fun · news-image-20261127](https://make.fun/badge/news-image-20261127.svg)](https://make.fun/bounty/news-image-20261127?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)
[![rank](https://make.fun/badge/news-image-20261127/sriwedari577/news-image-20261127/rank.svg)](https://make.fun/bounty/news-image-20261127/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)
[![reward](https://make.fun/badge/news-image-20261127/sriwedari577/news-image-20261127/reward.svg)](https://make.fun/bounty/news-image-20261127?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)

# One day in the news — Friday 27 November 2026

A single 1024×1024 broadsheet image of the day's news: 16 stories, every
one of which was reported on 27 November 2026 or carries its own dated
label on the page. Three lead stories with drawn scene bands (the Kuwait
drone attack, the New Zealand final election count — the coalition lost
its majority, 65 of 130 seats — and the Gukesh–Sindarov world chess
draw), six cards, and a numbered "Also on" list of seven, with an honest
DATE CHECK box listing what was cut and why, and a UTC timeline strip.
The image names the date visibly in the masthead.

Revision 2 (28 November) cut every item that turned out to be dated
26 November — the ECB succession, the Swedish Centre Party switch, the
Bank of England capital easing, the Mandelson papers, the Thanksgiving
social-media post, the Meta glasses case, and the OPEC+ output hold —
and the Kharge march item, whose permission was denied so the march did
not happen. It added six verified 27-November cards (Tokyo core CPI
+2.9%, Amazon strikes in 20+ countries, Brent at $96.19, China industrial
profits +20.1%, Australia's domestic gas reservation scheme, and Kim
Jong Un's nuclear vow as reported Thursday by KCNA and carried Friday
by AP) and seven verified "Also on" items. Every remaining story names
its outlet on the page, every card carries its source on its own line
under the deck plus a CONFIRMED / OFFICIAL / REPORTED status label, and
the footer no longer claims every story is dated 27 November in every
time zone. Research notes, with a source and date hook for every story,
were kept out of this repository.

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

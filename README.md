# The World in One Day — Friday 27 November 2026

[![Make.fun bounty](https://make.fun/badge/news-image-20261127.svg)](https://make.fun/c/news-image-20261127?utm_source=github&utm_medium=badge&utm_campaign=makefun)
[![Rank](https://make.fun/badge/news-image-20261127/sriwedari577/news-image-20261127/rank.svg)](https://make.fun/c/news-image-20261127)
[![Reward](https://make.fun/badge/news-image-20261127/sriwedari577/news-image-20261127/reward.svg)](https://make.fun/c/news-image-20261127)

A one-day newspaper front page for 27 November 2026: **36 stories across
7 regions**, every item sourced and dated on the page, with a numbers strip,
a 7-hook timeline, a region strip, and a DATE CHECK box that names what was
cut and what is boundary-dated.

## How it is drawn

`main.ts` is a self-contained renderer written for this entry (Node 22
standard library only, no network). It draws the whole page with an
own hand-authored stroke-vector font: glyph outlines on a 10×14 grid,
rasterized by exact point-to-segment distance with 3× supersampling, so
mixed-case text stays even and legible at the ~300px size the judge sees.
The PNG encoder is hand-written too (zlib + CRC32, per-row filter choice,
adaptive 256-colour palette by median cut), which keeps the output
deterministic and under the size cap.

## Run

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Writes `entry.png` (1024×1024). Two runs produce byte-identical output.

## Sources

Every story names its source and date on the page: AP, Reuters, BBC,
gov.uk, Computer Weekly, Euronews, Ukraine Air Force, PowerOutage.us,
Xinhua, ONS, Korea Exchange, Adobe Analytics, the Federal Prosecutor,
TfL/RMT, NBS, and others. Items first reported on 26 November carry
their true date in the DATE CHECK box; nothing on the page was invented.

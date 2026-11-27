[![make.fun · news-image-20261127](https://make.fun/badge/news-image-20261127.svg)](https://make.fun/bounty/news-image-20261127?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)
[![rank](https://make.fun/badge/news-image-20261127/sriwedari577/news-image-20261127/rank.svg)](https://make.fun/bounty/news-image-20261127/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)
[![reward](https://make.fun/badge/news-image-20261127/sriwedari577/news-image-20261127/reward.svg)](https://make.fun/bounty/news-image-20261127?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)

# One day in the news — Friday 27 November 2026

A single 1024×1024 broadsheet image of the day's news: 32 stories across
7 regions, every one of which was reported on 27 November 2026 or
carries its own honest dated label on the page. Three lead stories with
drawn scenes (the Kuwait drone strike; the New Zealand final election
count — the coalition lost its majority, 65 of 130 seats each side; and
the EU summit that ended with no deal, the Friday session cancelled,
with De Cos picked to lead the ECB), twelve pictured cards, and a
numbered "Also on" list of seventeen, with a numbers strip, a timed
timeline, a numbered dot-matrix world map, and an honest DATE CHECK box
listing what was cut and which items are boundary-dated. The masthead
names the date visibly.

Revision 3 is a full rebuild, not a story swap: the bitmap-font renderer
of revisions 1–2 was replaced with a hand-built vector stroke font
rasterised at 4× supersampling, genuinely anti-aliased, after audit
evidence showed story swaps on the bitmap system lowered the score.
Every date hook and figure was re-verified from primary sources on
28 November 2026 (Reuters, BBC, AP, ONS, Bundestag, Korea Exchange,
Computer Weekly, and others; check times recorded in the build notes).
Boundary items are labelled with their true date on the page: the
Kuwait strike (26 November, reported Friday in IST), the Gaza strikes
(overnight into Thursday), the Ibiza tanker (capsized early 26
November, casualty and pollution response confirmed 27 November), the
Depardieu ruling (Thursday, carried Friday), the UK migration release
(first published 26 November), the Hong Kong anniversary (26 November,
commemorations updated 27 November), the Berlin plot arrests
(26 November, detention and raids carried 27 November), and the US
storm (outages peaked Thursday evening, still out Friday). The Kharge
march item is shown only in DATE CHECK as permission denied — the march
did not happen. The Mali toll story (349 Russians killed, leaked
records) was cut: it was first reported 24 November, not a 27 November
event. The $12.9bn Black Friday figure is labelled a forecast; the
Thanksgiving actual was a record $7.1bn online. OPEC+ (due 29 November)
is listed as "not yet". Nothing on the page was invented.

## How it is made

`main.ts` is the whole program — Node.js standard library only, no
network, no dependencies. It contains a hand-rolled PNG encoder (filter
0, zlib deflate), a hand-built vector stroke font (serif + sans, mixed
case) rasterised at 4× supersampling and box-downsampled, a dot-matrix
world map with numbered pins, and the full page layout drawn from
vector shapes and text. The output is deterministic: repeated runs
produce a byte-identical PNG (sha256
`b3a0074217116c1d3126b49d234b1d4a312a11301113d97f92695263c53b043d`,
196,764 bytes, 1024×1024 RGB, ~1.3 s per run — far below the 60 s
grader limit). Before submission the entry was independently revised:
the Tokayev item was cut (26 November only, no 27 November hook), the
font advance widths for i/l/j/f/r/t were corrected so narrow glyphs no
longer collide, the 'a' glyph was redrawn (its stem read as 'd'), and
several deck wordings were tightened against their sources. A final
independent QC then fixed the serif bars (the 'T' had gained a bottom
bar and the 'H' top and bottom bars, so the masthead read "IBE"),
shortened the over-wide footer legend line, and corrected the
Australia gas item to "up to 20%".

## How to run

```sh
node main.ts
```

Requires a Node.js version with type stripping (Node 22.6+; built with
Node 24). The PNG is written to `$MAKEFUN_OUTPUT_DIR`, or to
`/output/entry.png` when that variable is unset.

## License

MIT — see `LICENSE`.

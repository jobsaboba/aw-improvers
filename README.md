# AW Improvers

**Live app:** <https://jobsaboba.github.io/aw-improvers/>

**Probable improvers in the day’s UK & Ireland all-weather handicaps.**

AW Improvers scans every all-weather handicap on a day (Wolverhampton, Kempton,
Lingfield, Southwell, Chelmsford City, Newcastle, Dundalk), checks every
declared runner, pulls the **in-running note from its previous run**, and then
weighs that excuse against what has changed today:

- a **drop in distance** (or step up — shown, not scored as a positive),
- a **claiming jockey** — today’s allowance against the previous rider’s,
- **weight carried** today against last time,
- **class and handicap-mark** change,
- proven course-and-distance form.

The result is a transparent points score for every runner, a “probable
improver” grade, and a phone-first PWA showing the exact quote and every
point.

## Quick start

```bash
# Build today (London date), console summary + data files
python3 ~/racing-scripts/aw_improvers.py

# Build a specific day
python3 ~/racing-scripts/aw_improvers.py --date 2026-12-26

# Refresh today's Sporting Life cards/store first, then rebuild
python3 ~/racing-scripts/aw_improvers.py --refresh

# Build the last 14 days quietly (for date navigation)
python3 ~/racing-scripts/aw_improvers.py --quiet --days 14

# Show every runner, not just flagged ones
python3 ~/racing-scripts/aw_improvers.py --date 2026-12-27 --all

# Commit data/ and push to GitHub Pages after building
python3 ~/racing-scripts/aw_improvers.py --publish

# Open the app locally
cd ~/projects/aw-improvers && ./start.sh      # http://localhost:8791/
```

The app is a static PWA in `~/projects/aw-improvers/`. Its data comes from
`~/racing-scripts/aw_improvers.py`, which writes `data/<date>.json` and
`data/index.json`.

### Daily automation

- **07:20** — `~/.local/bin/aw-improvers-morning.sh` runs
  `aw_improvers.py --refresh --publish`: refreshes today’s full-racing store and
  all-weather cards from Sporting Life, builds today’s day file, commits
  `data/` and pushes to GitHub Pages. Log:
  `~/racing-scripts/cache/aw-improvers-morning.log`.
- **13:00–23:30 every 30 min** — the family `results-refresh.sh` runs
  `aw_improvers.py --publish` straight after AW Claims has refreshed the
  all-weather cards. It rebuilds today from the fresh cards (results, late
  odds, non-runners) and pushes changes.
- Wrapper command: `~/.local/bin/aw-improvers` (passes through all flags).

## What “today” looks like

At launch on **Sunday 27 December 2026** the only all-weather meeting is
**Wolverhampton** — 8 races, **6 handicaps**, **63 declared runners** after two
non-runners. 12 runners clear the 18-point improver bar across five of the six
races.

Top of the day:

| # | Time | Horse | Odds | Pts | Grade | Core case |
|---|---|---|---|---:|---|---|
| 1 | 13:55 | Snaafy | 8/1 | 31 | Live improver | Drops 1.48f (1m 142y → 7f 36y), kept on for 3rd last time, 5 lb lighter than last run |
| 2 | 16:12 | Caromb | 16/1 | 28 | On the radar | Drops 1.55f, 5 lb claimer on today (0 lb last time), 3 lb lower mark |
| 3 | 16:45 | African Spirit | 10/1 | 24 | On the radar | Kept on for 3rd, 5 lb lighter, C&D winner, 2 lb lower mark |
| 4 | 16:12 | The Sweet Escape | 3/1 | 23 | On the radar | Drops 0.83f, kept on for 3rd, C&D winner |
| 5 | 17:45 | Mehmar | 13/8 | 23 | On the radar | Drops 0.97f (7f → 6f), won last time and stayed on, 2 distance wins |

Next on the radar: Cooramook (16/1, 22), Frank Stamper (9/2, 22),
Studious (11/4, 22), Blue Hill (7/2, 22), Paladin (8/1, 22), Mr Tony (10/1,
21), Ahead Of Fashion (12/1, 19).

The **15:05** race has no runner above 5 points — the app shows all 12 runners
but flags none rather than forcing a selection.

## Worked example — Clarissa Eclipse

This is the “unlucky horse” note from the 30 November 2026 Wolverhampton
20:00 race (`Midnite Built Different Handicap`, 1m 1f 104y):

> **Clarissa Eclipse** — 7th of 11, 2/1 favourite
> *“Prominent on inside, **short or room over 1f out**, soon weakened.”*

The model reads that as:

- **Hard-luck story +26** — strong excuse (`short or room over 1f out`) and the
  horse was prominent / in contention.
- **Fancied last time + hard-luck +4** — she was sent off 2/1 favourite.
- **Class / handicap mark +2** — small mark/class nudge on the day.
- **Score 32 · Live improver**, top of the 17:30 Wolverhampton field on
  **Boxing Day, 26 December**.

She won the 17:30 at Wolverhampton on 26 December at **12/1** by a neck from
Borderline Madness. In the app, open **How it works → Worked example → Open 26
Dec card**, or pick 26 December from the date dropdown and look at the 17:30 at
Wolverhampton. The 26 December card is included in the 14-day backfill.

## The scoring model

Every point is shown on the runner in the app. The score is a transparent sum,
not a probability.

### 1. Last-run note (the in-running comment + finishing position)

| Signal | Points |
|---|---:|
| Hard-luck story — strong excuse + in contention / closed late / top-five finish | **+26** |
| Trouble in running — strong excuse, not clearly in contention | **+16** |
| Won despite trouble | **+12** |
| Trouble but never involved | **+8** |
| Slow start, recovered (dwelt / slowly away / awkward start + headway or in the race) | **+10**, plus **+4** if ran on late |
| Slow start, late headway but never dangerous | **+6** |
| Slow start, no recovery | **+1** (or +4 if neutral) |
| Late headway / kept on | **+7** |
| In contention (led, pressed, prominent, close up, every chance…) | **+2** |
| Minor trouble (not much room, bumped, carried right/left) when in the race | **+4** |
| Wide / wayward but still ran on or in contention | **+2** |
| Weakened / one pace / no extra / outpaced, with no strong excuse | **−6** |
| Never involved / never dangerous / always towards rear / tailed off | **−12** |
| Finishing position | 2nd **+4** · won **+3** · 3rd **+2** · 4th/5th **+1** · 8th+ **−3** (excused by a clear hard-luck or recovered slow-start story) |
| Fancied last time (5/2 or shorter) + strong hard-luck excuse | **+4** |
| Recency | ran ≤21 days ago **+2** · off ≥60 days **−4** |

Strong excuses include: `short of room`, `short or room`, `no room`,
`not clear run`, `blocked`, `checked`, `hampered`, `denied`, `met trouble`,
`interrupted`, `squeezed for room`, `squeezed up`, `had to switch`, `tight for
room`. Note that `not much room` is treated as **minor**, not severe, and
“squeezed through” is not treated as trouble.

### 2. What changed today (only when the latest run was also flat)

**Distance drop**

| Drop in trip | Points |
|---|---:|
| ≥ 1.5f | **+14** |
| 0.75f – 1.49f | **+11** |
| 0.35f – 0.74f | **+7** |
| 0.12f – 0.34f | **+4** |
| Same trip / step up in trip | 0 |

**Claiming allowance vs the previous rider**

| Change in claim | Points |
|---|---:|
| +5 lb or more | **+11** |
| +3 to +4 lb | **+8** |
| +1 to +2 lb | **+4** |
| Keeps a 5 lb+ claim | **+5** |
| Keeps a 3–4 lb claim | **+3** |
| Loses 1–2 lb | **−2** |
| Loses 3 lb+ | **−5** |

**Weight carried (declared handicap weight)**

| Change | Points |
|---|---:|
| 5 lb+ lighter | **+6** |
| 2–4 lb lighter | **+4** |
| 1 lb lighter | **+2** |
| 3–4 lb heavier | **−2** |
| 5 lb+ heavier | **−4** |

**Class and handicap mark**

- Class drop ≥1: **+6**; class rise ≥1: **−4**.
- Mark 3 lb+ lower **+3**; 1–2 lb lower **+2**; 3–4 lb higher **−1**;
  5 lb+ higher **−3**.
- Combined class/mark factor is capped at **−6 … +8**.

**Proven form**

- Course-and-distance winner: **+3**.
- Otherwise any course or distance winner: **+1**.

### 3. Grades

| Grade | Score | Meaning |
|---|---:|---|
| Strong improver | **45+** | Excuse plus clear today-changes all line up |
| Live improver | **30–44** | Headline candidate (Clarissa Eclipse on 26 Dec was 32) |
| On the radar | **18–29** | Enough of a case to flag |
| Watch | **12–17** | Small positive or a case with a flaw |
| Thin case | under 12 | No meaningful improver trigger |
| No previous run | — | Not scored |

Odds are displayed from the racecard but are **not** part of the score.

## Data and refresh

- Race list and declared runners: `~/racing-scripts/ult_store/<date>.json`.
- Cards: `~/racing-scripts/cache/res-<date>-<race_id>.html` (Sporting Life
  `__NEXT_DATA__`, cached by the family backfill tools).
- Previous-run comment: `horse.previous_results[].ride_description` from the
  card, choosing the most recent run strictly before the date.
- Previous jockey and claim: read from the cached card for that previous
  `race_id` / date.
- Distance: parsed from the card’s `7f 36y` / `1m 142y` / `1m 1f 104y` strings
  into yards; 1 mile = 1760 yd, 1 furlong = 220 yd.
- `--refresh` calls the Sporting Life results index + `ult_backfill.py --days 1
  --refresh` for today’s store, then re-fetches every all-weather card for the
  date. A failed fetch never clobbers a good cached card.
- If the most recent run was a hurdle/chase, its comment is still read for
  excuses, but trip, claim, weight, class and mark comparisons are skipped as
  not like-for-like.
- Amateur, Q.R. and jump-jockeys races use inflated weights and no
  professional allowances. If either the previous run or today is one of those
  races, weight and claim are shown as `n/a` and not scored (trip, class and
  mark still are).

## Limits

- In-running comments are human-written summaries; the model matches phrases
  literally and can misread nuance or sarcasm. The quote is always shown so you
  can judge it yourself.
- A hard-luck story is not a guarantee. Clarissa Eclipse is a good example of
  the idea working; many flagged runners will not improve.
- Weight is the card’s declared handicap weight, which already reflects the
  declared rider and conditions. The claim allowance is separately compared to
  the previous rider’s allowance.
- This is a research/finder tool, not a tipping service or a guarantee. 18+.
  GamCare 0808 8020 133 · BeGambleAware.
- Not affiliated with Sporting Life or any bookmaker.

## Files

| Path | Purpose |
|---|---|
| `~/racing-scripts/aw_improvers.py` | Scanner, scorer, console readout, data writer |
| `~/projects/aw-improvers/index.html` | App shell + rules content |
| `~/projects/aw-improvers/styles.css` | Phone-first dark racing UI |
| `~/projects/aw-improvers/app.js` | Day / Radar / Rules logic |
| `~/projects/aw-improvers/data/` | `index.json` + per-day JSON (generated) |
| `~/projects/aw-improvers/manifest.webmanifest`, `sw.js`, `icons/` | PWA shell |

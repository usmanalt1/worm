---
name: worm-design-system
description: The Worm NBA app's visual design system ("direction B": light editorial with a scores strip, plus dark mode) — tokens, typography, primitives, page anatomy, and the migration status of each page. Use for ANY frontend work in frontend/src: building a page or section, adding a chart, styling a component, restyling an old page, adding dark-mode support, or when the user says something "looks off", "doesn't match", or wants the site consistent. Read before writing any JSX or CSS in this repo.
---

# Worm design system — direction B

The look is a data-journalism front page with a sports-app scores strip: white page (or near-black in dark mode), serif headlines, Inter body, hairline rules instead of boxes, and colour only where it means something. The approved target is the design canvas https://claude.ai/artifact/8Xzh7ZL8meBSYCdEGVmWcr (artboards "B · …"). Match it.

The previous look (dark broadcast scoreboard, Oswald all-caps, mono uppercase "kicker" labels, numbered "01" sections, one orange accent) was rejected for looking AI-generated. Don't bring any of it back.

## Tokens

Defined once in `src/index.css`, with a light and a dark value each, switched by Mantine's `data-mantine-color-scheme` attribute on `<html>`. Never hard-code a hex in a component.

| Role | Variable | Light | Dark |
|---|---|---|---|
| Page background | `--bg` | #ffffff | #121418 |
| Sunken surface: inputs, chips, hover rows | `--surface` | #f4f6f9 | #1a1d22 |
| Bar and chart tracks | `--track` | #eef0f3 | #23272e |
| Hairlines, gridlines, row dividers | `--rule` | #dfe2e7 | #2a2e35 |
| Section rules, masthead line, table head line | `--rule-strong` | #16191f | #eceef1 |
| Primary text and values | `--text` | #16191f | #eceef1 |
| Secondary text, standfirsts | `--text-2` | #424956 | #b3b9c3 |
| Tertiary text, axis ticks, captions | `--text-3` | #5d6573 | #8c94a1 |
| Model series, links, good, top-ranked | `--accent` (= `--good`) | #1747c9 | #7aa2ff |
| Misses, bad, bottom-ranked | `--bad` | #c25414 | #f0a06a |
| Awards and milestones | `--gold` | #a87a00 | #d8b24c |
| The logo's basketball only (`WormLogo`) | `--ball` / `--ball-seam` | #e2702a / #16191f | #ec8a46 / #16191f |
| Scores strip background (dark in both modes) | `--strip-bg` | #16191f | #0a0b0d |

`--good-rgb` and `--bad-rgb` hold the bare channels so shades can carry alpha: `rgba(var(--good-rgb), 0.2)`.

**Colour discipline.** Blue means the model, a link, or "good". Orange means a miss or "bad". Team colour means identity only (see `worm-colour`). Gold is for milestones. The logo's orange basketball (`--ball`) is branding, not data, and is never used elsewhere. Anything else is greyscale. Prefer blue/orange over red/green: it is colour-blind safe.

## Typography

- **Headlines (h1, h2, h3, big numbers):** `var(--serif)` = Newsreader, weight 600, sentence case, letter-spacing −0.02em on h1. Never uppercase.
- **Body, labels, table heads, UI:** `var(--sans)` = Inter, inherited. Labels are 12–13px weight 600 in `--text-3`, sentence case (the `.label` class).
- **Numbers in tables, scores, percentages:** Inter with `font-variant-numeric: tabular-nums` (the `.num` class) so columns don't jitter. No monospace font.
- **Standfirst** (the line under a page headline): serif, 18–19px, `--text-2`.

## Page anatomy

1. **Masthead.** "The Worm" in serif, the date line, and nav links along the top, with a `--rule-strong` line under it. A colour-scheme toggle sits at the end of the nav. There's no sidebar.
2. **Scores strip** above the masthead on every signed-in page: the latest day's final scores (winner bold, a dot for a correct call, a ring for a miss), each a button opening its box score, then the next slate with the model favourite. The Teams page's "Around the league" section (`Teams/AroundTheLeague`) is the fuller version: the last five game days, each game with the model's pick and Correct/Missed. Both join scores to predictions by `game_id`.
3. **Page head:** a short blue label ("Predictions · backtest"), a serif h1, and a standfirst. Headlines are plain titles for now. Finding-style generated headlines are planned separately, so don't invent copy pipelines.
4. **Sections:** a 3px `--rule-strong` top rule, a serif h2, and a one-line description. No numbering, no boxes around whole sections.
5. **Tables:** a `--rule-strong` line under the head, `--rule` between rows, numbers right-aligned in `.num`, and rank shading via `RankCell` with a legend sentence above the table.

## Layout rules

- **Root font-size is 16px** (Mantine default). Use Mantine layout props or plain CSS freely.
- **Page container:** `max-width: 1280px; margin: 0 auto; padding: 32px 24px 72px`.
- **Two-column pages** (story + sidebar): a flex row with `flex-wrap: wrap`, main `flex: 999 1 640px; min-width: 0`, side `flex: 1 1 340px`, so it stacks on phones.
- **Radii:** 4px on inputs, buttons and chips. Cards are rare. Prefer rules and whitespace.
- **Mobile:** everything works at 375px. Wide tables scroll inside an `overflow-x: auto` box, and the nav collapses behind a burger.

## Primitives (`src/components/ui/`)

Reuse before writing new markup. Status shows where each sits in the migration.

| Primitive | Job |
|---|---|
| `PageHero` | label + h1 + standfirst; `compact` for tool pages |
| `SectionHeader` | thick rule + serif h2 + description; filters go in `meta` |
| `StatCard` | large serif number + label + comparison note |
| `Panel` | a titled block under a 1px rule; `accent` gives the lead one a blue rule |
| `RankCell` | table cell shaded by league rank (`lib/colour` `shade` + `percentile`) |
| `AccuracyChart` | rolling hit-rate line; window scales with games; pass `width` when full width |
| `ScatterPlot` | labels every point (collision-aware) up to 40 points, hover beyond that |
| `Leaderboard`, `PredictionBar`, `FormStrip`, `CalibrationChart`, `TrendLines`, `DivergingRows`, `FactorBars` | ranked list, matchup, hit/miss run, calibration, small multiples, diverging bars |
| `TeamChip` | team identity swatch, see `worm-colour` |
| `ColorSchemeToggle` | light/dark switch |
| Shell: `Masthead`, `ScoresStrip` (`components/Shell/`) | on every signed-in page |

Charts are hand-built from SVG/divs so they inherit tokens. Conventions: legend above the plot in `.label` style, gridlines in `--rule`, tracks in `--track`, axis ticks in `--text-3`, primary series in `--accent`, a comparison series in `--text-3` dashed, labels written on the chart instead of a floating tooltip where possible, zero-based bars, and never colour alone (pair it with sign, length or shape).

## Copy and states

- Plain and specific. Subtitles say what the reader learns. No wry microcopy, no "SECURE ENTRY"-style labels.
- Every data component handles loading, empty and error states. Empty text is 14px `--text-3`.
- Dates use `toLocaleDateString(undefined, { month: 'short', day: 'numeric' })`. Separators are ` · `.

## Migration status

The B redesign is complete. Every page uses the tokens above, and the legacy names (`--paper`, `--panel`, `--worm`…), `.kicker` and the numbered `SectionHeader` are gone. Don't reintroduce them. Players' sections live in `components/Players/` and `MostImproved` lives in `components/Analytics/`.

Mantine reads its body, text, dimmed and border colours from our tokens through `cssVariablesResolver` in `theme.ts`. Without it, light mode silently falls back to Mantine's own palette. Filled primary buttons take their text colour from `--mantine-primary-color-contrast` for the same reason.

Market odds and injury lines from the mockups need API fields that don't exist yet. Leave them out rather than faking them.

## Review checklist

- [ ] No hex/rgb literals outside `index.css`, `theme.ts` and `lib/colour.ts` (`grep -rnE "#[0-9a-fA-F]{3,6}\b|rgba?\(" src/components`).
- [ ] Checked in both light and dark mode.
- [ ] Headlines serif and sentence case. No uppercase labels, no monospace.
- [ ] Blue/orange carry meaning. Team colour is identity only.
- [ ] Loading, empty and error states exist.
- [ ] Works at 1024px and 375px.

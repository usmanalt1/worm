---
name: worm-colour
description: How colour carries meaning in the Worm NBA app — real team colours (dbt seed → API → TeamColoursProvider → TeamChip), rank/percentile shading, diverging good/bad scales, gold for milestones, and keeping all of it readable in both light and dark mode. Use whenever showing a team, shading a table or stat by rank, building hot/cold or plus/minus visuals, touching lib/colour.ts or TeamColoursProvider, or when a colour looks wrong in one of the two modes. Works with worm-design-system, which owns the tokens.
---

# Worm colour

Colour in this app has exactly four jobs, and each colour does one of them:

1. **Judgement**: blue `--good` means good, top-ranked, or a correct call. Orange `--bad` means bad, bottom-ranked, or a miss.
2. **The model**: `--accent`, the same blue, for the model's series, links and the "look here" element.
3. **Identity**: team colours, from the API, for chips, swatches and matchup fills.
4. **Milestones**: `--gold` for awards, triple-doubles, season highs and 10+ streaks. Solid badge, never in charts.

Everything else is greyscale from the tokens. If a colour isn't doing one of these jobs, remove it.

## Data colour

- **Rank / percentile shading** (`shade()` in `lib/colour.ts`): no fill between the 42.5th and 57.5th percentile. Outside that band, alpha ramps from 0.08 to 0.32, blue above and orange below. It uses `rgba(var(--good-rgb), α)` so the shade follows light/dark mode. Compute percentiles against the full qualified league for the season (the min-games rule in `worm-analytics`), never just the rows on screen.
- **Lower-is-better stats** (TOV, DRtg, losses) invert before shading, so blue always means good.
- **Diverging values** (form delta, plus/minus, model-vs-market): `divergingColour()`, which returns blue for up and orange for down, with the bar direction and the +/− sign also carrying the meaning.
- **Legend:** every shaded table says what the shading means in one line above it ("Shaded by league rank: blue is top ten, orange is bottom ten").
- **Never by hue alone:** the number, the sign, or the bar length must also tell the story.

## Team colour

- Source: `display_hex` / `alt_display_hex` from `pipeline_nba/seeds/team_colours.csv` via `GET /api/nba/db/team_colours`, joined client-side through `TeamColoursProvider`. Look teams up by id, abbreviation, or normalised name.
- **Both modes.** The seed colours are tuned for dark mode: all pass 3:1 against the dark background. On white, 25 of the 60 fail (Spurs silver, Nuggets/Pacers gold, Grizzlies blue, most alts). So in light mode the provider runs every team colour through `ensureContrast(hex, LIGHT_BG)`, which darkens it until it reaches 3:1. Don't add separate light columns to the seed.
- **Allowed:** chips, small swatches beside a name, probability-bar fills, a 3–4px left rule on a table row, lightly tinted tracks (≤ 14%).
- **Not allowed:** body text, large backgrounds, data scales. Team colour never says good or bad.
- **Matchups:** two teams side by side always go through `useTeamPair()`. It swaps the away side to its alt colour when the two are within RGB distance 45, and falls back to `--home`/`--away` for unknown teams.
- **Chip text:** `chipText(hex)` picks `--on-colour-dark` or `--on-colour-light`. These two tokens don't flip with the colour scheme, because the chip fill doesn't flip either.
- **Unknown team:** a neutral `--surface` chip with `--text-2` text. Never crash or render a blank chip.

## Checks

- [ ] `python .claude/skills/worm-colour/scripts/check_contrast.py pipeline_nba/seeds/team_colours.csv` exits 0. It checks the dark background and the alt-swap clashes. Light mode is covered at runtime by `ensureContrast`.
- [ ] Every matchup goes through `useTeamPair`.
- [ ] No hex/rgba literals in components. Colours come from tokens, `lib/colour.ts`, or the provider.
- [ ] Shaded views have a legend line, and lower-is-better stats are inverted.
- [ ] Looked at in both light and dark mode.

# OpenKrillion — Echo Air Group build

An independent Krillion-inspired rare-answer trivia game. It uses the MIT-licensed OpenKrillion application plus a separately attributed historical answer archive.

## Play online

**GitHub Pages:** https://echoairgroup.github.io/Krillion/

The published edition runs in the browser without a paid server, login or API key. Sessions, answers, scores and no-repeat progress stay in localStorage on that device.

## Gameplay

- Seven prompts per dive.
- A 3-second reading preview, then 25 seconds to answer.
- Published answer tiers: Plankton (10), Schooler (30), Rare (60), Deep Cut (85), and One in a Krillion (100) points.
- Every point adds 10 metres. A perfect 700-point dive reaches 7,000 metres.
- Exact answer matching, aliases where supplied, and conservative typo suggestions.
- Incorrect answers can be edited and retried while the timer is running.
- Results include depth, score, each answer's tier, and an expandable accepted-answer sheet.

The source archive does not publish a Too Clever (15-point) answer list. The scoring model retains the 15-point tier for compatibility, but this build does not invent Too Clever answers.

## Question archive and modes

The game uses **210 unique prompt sets** selected from the historical Krillion Daily Dive Dataset. The imported archive contains **7,218 sample answer entries** across the five tiers made available in that dataset. It spans historical entries from July through November 2026. Duplicate prompt wording and unsuitable categories/answers have been filtered.

- **Daily:** one deterministic seven-prompt rotation per New York calendar day. Everyone using this build gets the same set on that date. These are historical archive prompts, not the original live Krillion Daily Dive.
- **Unlimited:** play as many seven-prompt sessions as you like. A player sees all 210 prompts once before the pool cycles — 30 complete dives without a repeated prompt.
- Daily and Unlimited progress are saved separately. Unlimited does not change the daily streak.

The source publishes sample picks (up to 10 answers per tier), not the complete original answer bank. Some accurate answers may therefore still be missing.

## Attribution and licenses

The application code and its procedural assets are MIT-licensed, based on the independent OpenKrillion reconstruction described in `THIRD_PARTY_NOTICES.md`.

The historical prompts and answer samples are adapted from **Krillion Daily Dive Dataset**, maintained by KrillionHQ / StruggleYang, licensed under **Creative Commons Attribution 4.0 International (CC BY 4.0)**:
https://github.com/StruggleYang/krillion-dataset

The data has been filtered, deduplicated and repackaged for this independent project. Attribution and modification details are in `DATA_ATTRIBUTION.md`. OpenKrillion is not affiliated with or endorsed by Krillion or its creator.

## Local development

Requirements: Node.js 24+ and npm.

```sh
npm ci
npm run build
npm test
npm run dev
```

Open `http://localhost:3051`. Wrangler runs the Worker edition with local D1 and R2 emulation. The GitHub Pages build is browser-only.

## Validation

```sh
npm test
npm run build
npm run check
npm run test:audio
npm run test:mobile
npm run test:art
```

Never commit credentials, production bindings, API tokens, `.dev.vars`, database dumps or private player data.
# OpenKrillion — Echo Air Group build

An independent Krillion-inspired rare-answer trivia game. This repository contains the Echo Air Group build of the MIT-licensed OpenKrillion reconstruction, with an additional Unlimited mode.

## Modes

- **Daily:** one seven-prompt dive per date. Where configured, the Worker synchronizes the current public reference puzzle.
- **Unlimited:** play as many seven-prompt dives as you like. A separate set of 28 independently written prompt categories is shuffled into groups of seven. A player sees every prompt once before the pool cycles. Unlimited answers and rarity tiers are independently curated estimates; they are not original Krillion player statistics.
- Daily results and Unlimited sessions are stored separately. Unlimited sessions do not affect daily streaks or population comparisons.

The game includes a timed answer flow, typo correction, answer validation, six rarity tiers, animated descent, sound, score report, answer review, history, settings, and responsive layout.

## Source and attribution

This project is independent of and not affiliated with Krillion / krillion.io. It is not the original Krillion source code.

The application source and original procedural assets were imported from [VulcanEon/openkrillion.com-service](https://github.com/VulcanEon/openkrillion.com-service), which is licensed under the MIT License. The MIT license and third-party notices are retained in this repository. This build adds its own Unlimited question bank and no-repeat session selection.

Reference daily prompts and answer lists, when synchronization is enabled, remain subject to their own source terms. No original player distributions or private player records are included.

## Local development

Requirements: Node.js 24+ and npm.

```sh
npm ci
npm run build
npm run db:local
npm run dev
```

Open `http://localhost:3051`. Wrangler runs a local Worker with SQLite-backed D1 and local R2 emulation.

The small independent sample bank keeps the daily route playable without external services. To synchronize the public daily reference endpoint in a local environment, configure `REFERENCE_SYNC=true` in your local Wrangler variables. Do not commit credentials or production bindings.

## Validation

```sh
npm test
npm run build
npm run check
npm run test:audio
npm run test:mobile
npm run test:art
```

The test suite covers server-owned scoring, duplicate submission protection, browser ownership, timed rounds, pause/resume, reference validation, and Unlimited prompt cycling.

## Deployment

This app is a Cloudflare Worker, not a pure static GitHub Pages site. It needs a Cloudflare Worker, a D1 database and an R2 bucket. Configure these using a private `wrangler.production.jsonc` copied from `wrangler.jsonc`, apply the migrations, then deploy with `npm run deploy`.

Never commit production bindings, API tokens, `.dev.vars`, database dumps or private player data.

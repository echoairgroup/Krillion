# OpenKrillion models and game capabilities

Canonical: https://echoairgroup.github.io/Krillion/models.md

No generative AI model is available or called by this game. The models.md filename follows the agent documentation convention; this is a trivia game, not an AI generation workspace.

## Available workflows
- Daily seven-prompt trivia
- Unlimited dives with 28 original prompts and no repeats until the pool is exhausted
- Six rarity tiers
- Typo correction with confirmation
- Animated ocean descent
- Synthesized sound effects
- Score and depth report
- Answer review
- Local history and streaks
- Independent estimated rarity tiers in Unlimited mode
- Shareable results
- Low-power and colorblind modes

Gameplay language: English. Help and AI questions: English and Chinese.

Answers are checked against prepared entries, with normalization, known aliases and conservative typo correction. The GitHub Pages edition performs this check locally in the browser. A separately deployed Worker can synchronize public daily reference snapshots into D1; the static edition instead uses a clearly identified sample daily bank.

No accounts, multiplayer, themed packs, checkout or cross-device account sync is implemented. Unlimited sessions do not change the daily score or streak. Prompts are cycled without repeats until the 28-question pool is exhausted.

Play: https://echoairgroup.github.io/Krillion/
Pricing: https://echoairgroup.github.io/Krillion/pricing.md

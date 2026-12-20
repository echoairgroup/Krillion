import { mkdir, writeFile, copyFile, readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { shrimp, fish, squid, angler } from './pixel-art.mjs';
import { siClaude, siPerplexity, siGooglegemini } from 'simple-icons';
import { documents } from '../src/docs.mjs';
import { SITE } from '../src/config.mjs';
import { homePage, infoPage } from '../src/html.mjs';

await mkdir('public/assets',{recursive:true});
const sprite=shrimp();
for(const[name,svg]of Object.entries({'krill':sprite,'krill-gold':shrimp('gold'),'evil':shrimp('evil'),'schooler':fish(),'tooclever':fish(true),'rare':squid(),'deepcut':angler()}))await writeFile('public/assets/'+name+'.svg',svg);
await copyFile('node_modules/@fontsource/vt323/files/vt323-latin-400-normal.woff2','public/assets/vt323-latin-400-normal.woff2');
await copyFile('node_modules/@fontsource/vt323/LICENSE','public/assets/VT323-LICENSE.txt');
for(const[name,icon]of [['claude',siClaude],['perplexity',siPerplexity],['gemini',siGooglegemini]])await writeFile(`public/assets/${name}.svg`,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" role="img"><title>${icon.title}</title><path fill="currentColor" d="${icon.path}"/></svg>`);
for(const name of ['chatgpt','grok']){const text=await readFile(`public/assets/${name}.svg`,'utf8');if(!text.includes('<svg')||/<script|\bonload\s*=|\bonerror\s*=/.test(text))throw new Error('Invalid local icon: '+name);}
for(const[size,name]of [[32,'favicon.png'],[180,'apple-touch-icon.png'],[256,'icon.png']]){
  const bg=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${size/6}" fill="#09192b"/></svg>`);
  await sharp(bg).composite([{input:await sharp(Buffer.from(sprite)).resize(Math.floor(size*.8),Math.floor(size*.8),{kernel:'nearest'}).png().toBuffer(),gravity:'centre'}]).png().toFile('public/assets/'+name);
}
const og=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#93d5e6"/><stop offset="1" stop-color="#dbf0f1"/></linearGradient><linearGradient id="sea" x2="0" y2="1"><stop stop-color="#1d5580"/><stop offset="1" stop-color="#050a14"/></linearGradient></defs><rect width="1200" height="630" fill="#050a14"/><path fill="url(#sky)" d="M0 0h1200v330H0z"/><path fill="url(#sea)" d="M0 320q150-12 300 0t300 0t300 0t300 0v310H0z"/><g fill="#fff" opacity=".75"><path d="M90 76h30V58h70V42h70v18h35v20h40v24H90zM860 60h40V42h80V26h50v18h40v24h50v22H860z"/></g><text x="598" y="213" text-anchor="middle" font-family="monospace" font-size="82" font-weight="bold" letter-spacing="4" fill="#ff5d8f">OPENKRILLION</text><text x="605" y="206" text-anchor="middle" font-family="monospace" font-size="82" font-weight="bold" letter-spacing="4" fill="#4de3ff">OPENKRILLION</text><text x="601" y="210" text-anchor="middle" font-family="monospace" font-size="82" font-weight="bold" letter-spacing="4" fill="#e8f1ff">OPENKRILLION</text><text x="600" y="275" text-anchor="middle" font-family="monospace" font-size="23" letter-spacing="7" fill="#258ca8">THE OPEN-SOURCE DAILY DIVE</text><text x="600" y="427" text-anchor="middle" font-family="monospace" font-size="25" fill="#d5e7f4">7 prompts · 25 seconds · think rare, dive deeper</text><rect x="300" y="480" width="600" height="67" fill="#101d33" stroke="#4de3ff" stroke-width="3"/><text x="600" y="524" text-anchor="middle" font-family="monospace" font-size="27" letter-spacing="5" fill="#e8f1ff">▼ BEGIN DESCENT ▼</text><text x="600" y="595" text-anchor="middle" font-family="monospace" font-size="17" letter-spacing="3" fill="#7d93b8">openkrillion.com · free to play · MIT source code</text></svg>`;
await sharp(Buffer.from(og)).png().toFile('public/assets/og.png');
// Build snapshots document drift; HTTP routes use the same renderers and configuration.
await mkdir('docs/generated',{recursive:true});
for(const[path,body]of Object.entries(documents()))await writeFile('docs/generated/'+path.slice(1),body);
const text=homePage().replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<[^>]+>/g,' '),words=text.match(/[A-Za-z]+(?:[’'-][A-Za-z]+)*/g)||[],count=words.filter(w=>w.toLowerCase()==='krillion').length;
await writeFile('docs/build-report.json',JSON.stringify({name:SITE.name,words:words.length,krillion:count,density:count/words.length*100,documents:Object.keys(documents()),languages:SITE.languages},null,2)+'\n');
console.log(`Built original pixel assets, font and five local AI icons. Homepage: ${words.length} words; krillion ${count} (${(100*count/words.length).toFixed(2)}%). Four documents synchronized.`);

if(words.length<=1500||count/words.length<=.03)throw new Error('Homepage word count or keyword density below requested threshold');

// GitHub Pages distribution. The Worker app remains the source of truth; this
// build emits a browser-only edition that stores guest progress in localStorage.
const staticize = html => html
  .replaceAll('href="/"', 'href="./"')
  .replaceAll('href="/style.css"', 'href="./public/style.css"')
  .replaceAll('src="/app.mjs"', 'src="./public/app.mjs"')
  .replaceAll('src="/assets/', 'src="./public/assets/')
  .replaceAll('href="/assets/', 'href="./public/assets/')
  .replaceAll('href="/privacy"', 'href="./privacy.html"')
  .replaceAll('href="/about"', 'href="./about.html"')
  .replaceAll('href="/llms.txt"', 'href="./llms.txt"')
  .replaceAll('href="/llms-full.txt"', 'href="./llms-full.txt"')
  .replaceAll('href="/pricing.md"', 'href="./pricing.md"')
  .replaceAll('href="/models.md"', 'href="./models.md"')
  .replaceAll('href="/?lang=', 'href="./?lang=')
  .replaceAll(SITE.origin + '/about"', SITE.origin + '/about.html"')
  .replaceAll(SITE.origin + '/privacy"', SITE.origin + '/privacy.html"')
  .replaceAll(SITE.origin + '/assets/', SITE.origin + '/public/assets/');

const fullHome = homePage('en', { LOCAL_DEVELOPMENT: 'true', STATIC_GAME: 'true' });
const guideStart = fullHome.indexOf('<details id="guide"');
const appScriptStart = fullHome.indexOf('<script type="module" src="/app.mjs">');
const compactGuide = '<details id="guide" class="guide-panel"><summary class="guide-toggle">How to play</summary><div class="guide-sheet"><button class="close" id="close-guide" aria-label="Close guide">×</button><article class="guide-content"><p class="eyebrow">OPENKRILLION · QUICK GUIDE</p><h2>Seven answers. One ocean.</h2><p>Read each prompt, then submit one answer before the 25-second timer ends. Rarer accepted answers earn more points and take your diver deeper.</p><p><strong>Daily:</strong> one shared seven-question historical rotation each New York day; not the original live Daily Dive. <strong>Unlimited:</strong> play repeatedly; 210 historical prompt sets are shuffled into groups of seven, with no repeats until all 210 have been used.</p><p>The archive contains samples from five published tiers, not the complete accepted-answer list. Too Clever (15 points) is not present in the source; some valid answers may be missing. This is an independent open-source game, not the official Krillion website.</p><p><a href="' + SITE.repository + '" target="_blank" rel="noopener noreferrer">Source code on GitHub ↗</a> · <a href="./privacy.html">Privacy</a> · <a href="./about.html">About</a></p></article></div></details>';
if (guideStart < 0 || appScriptStart <= guideStart) throw new Error('Could not isolate the expandable guide for the static edition');
const compactHome = fullHome.slice(0, guideStart) + compactGuide + fullHome.slice(appScriptStart);
await writeFile('index.html', staticize(compactHome));
const compactInfo = path => {
  let page = infoPage(path).replace(/<section class="agent-docs"[\s\S]*?<\/section>/, '');
  if (path === '/about') page = page.replace(
    "When available, published daily categories and prepared answer tiers are synchronized from public reference endpoints, cached in this service's D1 database, and used for local answer validation. Aliases and correction behavior may differ. If synchronization is unavailable, a clearly identified sample daily bank keeps the game playable. Unlimited uses the independent 28-prompt bank. Player distributions are computed from this site's own games.",
    "The GitHub Pages edition uses a clearly labelled, independently assembled sample bank for Daily mode. Unlimited uses its independent 28-prompt bank with no repeats until all 28 prompt categories have appeared. A separately deployed Worker can synchronize public reference puzzles into D1 when explicitly configured. The static edition has no server-backed player statistics or global leaderboard."
  );
  return page;
};
await writeFile('about.html', staticize(compactInfo('/about')));
const staticPrivacy = infoPage('/privacy')
  .replace('This independent game can be played without an account. We use a random browser identifier, not a name or email, to resume a dive. This page describes the implemented service.', 'The GitHub Pages edition runs in your browser without an account. A random browser identifier is stored locally so an unfinished dive can be resumed on this device.')
  .replace('Preferences, draft answers and a copy of completed history are stored locally in your browser. The server stores your random identifier, game date, accepted answers, scores and round timing in Cloudflare D1. Clearing browser storage removes the local copy and identifier. There is no cross-device login or account sync.', 'Preferences, draft answers, completed history, game sessions and the random browser identifier are stored in localStorage on this device. The GitHub Pages edition does not send game answers or scores to a game server. Clearing browser storage removes this local data. There is no cross-device login or account sync.')
  .replace('This site uses Plausible on analytics.howtosurvive.ai, Google Analytics 4 and Microsoft Clarity when their production integrations are enabled. They measure page visits, game events and site usability. Clarity is configured to mask typed input; answer text is not attached to analytics events. Analytics scripts are disabled on localhost and automated test runs.', 'The GitHub Pages edition does not load analytics scripts or send answer text to analytics services.')
  .replace('Cloudflare hosts the application and D1 database. R2 stores assets and reference puzzle snapshots. Public reference categories and answer lists may be synchronized from krillion.io. No user answers are sent to that reference service.', 'GitHub Pages serves the static game files. Daily uses a deterministic historical archive rotation, not the original live Krillion daily set. Unlimited uses a 210-prompt archive. Historical sample-answer attribution and modifications are documented in DATA_ATTRIBUTION.md.')
  .replace("The essential ok_player cookie is HttpOnly, SameSite=Lax and Secure on HTTPS. It identifies a browser's game history. Third-party analytics may use their own storage and cookies.", 'The GitHub Pages edition does not set a server cookie. A random identifier and game progress are stored in localStorage on this device.')
  .replace('Game records are retained for history and statistics. Rate-limit records are short-lived. For a data request, open a repository issue without posting personal information; arrange private details separately. We do not sell player records. We collect no payment information because checkout is not implemented.', 'Local game records remain in this browser until its site data is cleared. There is no account or cross-device record. We do not sell player records and do not collect payment information.');
const pagesPrivacy = staticPrivacy
  .replace('Daily score comparisons use completed daily games on OpenKrillion. Unlimited scores are excluded. Voluntary ratings and suggestions are saved if submitted; do not include personal information.', 'The GitHub Pages edition has no server-backed comparisons or global player statistics. Optional feedback is stored locally in this browser; do not include personal information.')
  .replace('<h2>External AI links</h2><p>AI icons open third-party services with a public product question. Opening them shares that question with the selected provider. No game answer, identifier or private history is included.</p>', '');
await writeFile('privacy.html', staticize(pagesPrivacy.replace(/<section class="agent-docs"[\s\S]*?<\/section>/, '')));
for (const [path, body] of Object.entries(documents())) {
  const staticDocument = body.replaceAll(SITE.origin + '/privacy', SITE.origin + '/privacy.html').replaceAll(SITE.origin + '/about', SITE.origin + '/about.html');
  await writeFile(path.slice(1), staticDocument);
}
await writeFile('robots.txt', 'User-agent: *\nAllow: /\n');
await writeFile('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  ['/', '/about.html', '/privacy.html'].map(path => `<url><loc>${SITE.origin}${path}</loc></url>`).join('') +
  '</urlset>');
await writeFile('.nojekyll', '');
console.log('Generated GitHub Pages browser build: index.html, about.html, privacy.html and public documentation. Daily uses a shared historical archive rotation; Unlimited draws from 210 prompts.')


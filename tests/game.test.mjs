import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker, { validateReference } from '../src/worker.mjs';
import { DEMO } from '../src/demo.mjs';
import { SITE } from '../src/config.mjs';
import { documents, aiLinks } from '../src/docs.mjs';
import { etDate, resetAt, normalize, matchAnswer, TIERS } from '../public/rules.mjs';
import { homePage } from '../src/html.mjs';
import { createStaticApi } from '../public/static-api.mjs';
import { UNLIMITED_BANK, dailyPuzzleFor } from '../public/game-data.mjs';

function database(){
  const db=new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../migrations/0001_initial.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('../migrations/0002_pause.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('../migrations/0003_unlimited_packs.sql',import.meta.url),'utf8'));
  const prepare=sql=>({
    bind(...args){
      const s=db.prepare(sql);
      return {
        async first(){return s.get(...args)||null},
        async all(){return {results:s.all(...args)}},
        async run(){const r=s.run(...args);return {success:true,meta:{changes:Number(r.changes)}}},
      };
    },
    async first(){return db.prepare(sql).get()||null},
  });
  return{prepare,async batch(statements){db.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}},close:()=>db.close()};
}
function service(){const env={DB:database(),BUCKET:{put:async()=>{},get:async()=>null},LOCAL_DEVELOPMENT:'true',REFERENCE_SYNC:'false',ASSETS:{fetch:async()=>new Response('not found',{status:404})}};let cookie='';return{env,async call(path,data,extra={}){const r=await worker.fetch(new Request('http://localhost:3051'+path,{...(data===undefined?{}:{method:'POST',body:JSON.stringify(data),headers:{'Content-Type':'application/json','Cookie':cookie,...extra}}),...(data===undefined?{headers:{Cookie:cookie,...extra}}:{})}),env,{});if(r.headers.get('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];return{status:r.status,body:await r.json()}},cookie:()=>cookie};}

test('New York reset follows DST rather than device midnight',()=>{
  assert.equal(etDate(Date.parse('2026-10-17T03:59:59Z')),'2026-10-16');
  assert.equal(etDate(Date.parse('2026-10-17T04:00:00Z')),'2026-10-17');
  assert.equal(new Date(resetAt('2026-10-17')).toISOString(),'2026-10-18T04:00:00.000Z');
  assert.equal(new Date(resetAt('2026-12-17')).toISOString(),'2026-12-18T05:00:00.000Z');
});
test('answer matching normalizes accents, uses supplied aliases and avoids short fuzzy guesses',()=>{
  const answers=[{answer:'Mashed potatoes',tier:'plankton',aliases:['mashed']},{answer:'Yttrium',tier:'deepcut',aliases:[]},{answer:'São Tomé and Príncipe',tier:'rare',aliases:['Sao Tome and Principe']}];
  assert.equal(normalize('São Tomé & Príncipe'),'saotomeandprincipe');
  assert.equal(matchAnswer('mashed',answers).answer,'Mashed potatoes');
  assert.equal(matchAnswer('Yttrum',answers).correction,true);
  assert.equal(matchAnswer('xyz',answers),null);
  assert.equal(matchAnswer('zzzzzzzzzz',answers),null);
});
test('reference import validates date, question identity and tier whitelist',()=>{
  const date='2026-10-17';const today={date,dayNumber:94,prompts:DEMO.prompts.map(({id,text})=>({id,text}))},reveal={date,prompts:structuredClone(DEMO.prompts)};
  assert.equal(validateReference(today,reveal,date).prompts.length,7);
  assert.throws(()=>validateReference(today,{...reveal,date:'2026-10-18'},date));
  reveal.prompts[0].text='Different question';assert.throws(()=>validateReference(today,reveal,date));
});
test('seven rounds are scored on server; retries cannot duplicate points; other browsers cannot read the run',async()=>{
  const s=service();let{body:game}=await s.call('/api/start',{});const id=game.runId;
  const correction=await s.call('/api/answer',{runId:id,round:0,answer:'mashed'});assert.equal(correction.body.correction,'Mashed potatoes');
  const rejected=await s.call('/api/answer',{runId:id,round:0,answer:'zzzzzzzzzz'});assert.equal(rejected.body.rejected,true);
  for(let i=0;i<7;i++){
    const answer=DEMO.prompts[i].answers.find(a=>a.tier==='krillion').answer;
    const result=await s.call('/api/answer',{runId:id,round:i,answer,confirm:true,score:99999});assert.equal(result.status,200);assert.equal(result.body.result.score,TIERS.krillion.score);game=result.body.state;
    const duplicate=await s.call('/api/answer',{runId:id,round:i,answer});assert.equal(duplicate.body.alreadyScored,true);assert.equal(duplicate.body.state.results.length,i+1);
    if(i<6){const n=await s.call('/api/next',{runId:id});assert.equal(n.body.round,i+1);}
  }
  assert.equal(game.score,700);assert.equal(game.completed,true);
  const same=await s.call('/api/start',{});assert.equal(same.body.runId,id);
  const review=await s.call('/api/review?run='+id);assert.equal(review.status,200);assert.equal(review.body.betterThan,null);assert.equal(review.body.population,0);
  const other=service();const missing=await other.call('/api/state?run='+id);assert.equal(missing.status,404);
  const csrf=await s.call('/api/start',{}, {Origin:'https://evil.example'});assert.equal(csrf.status,403);
  s.env.DB.close();other.env.DB.close();
});

test('unlimited dives use seven distinct prompts and exhaust a no-repeat pool before recycling',async()=>{
  const s=service(),seen=new Set();
  for(let dive=0;dive<30;dive++){
    const {body:g}=await s.call('/api/start',{unlimited:true});
    assert.equal(g.mode,'practice');
    assert.equal(g.prompts.length,7);
    assert.match(g.source,/CC BY 4.0/);
    for(const prompt of g.prompts){
      assert.ok(!seen.has(prompt.id),`Prompt repeated before the pool was exhausted: ${prompt.id}`);
      seen.add(prompt.id);
    }
    const firstAnswer=g.prompts[0];
    const accepted=await s.call('/api/answer',{runId:g.runId,round:0,answer:firstAnswer.answers?.[0]?.answer||'not-an-answer',timeout:true});
    assert.equal(accepted.status,200);
  }
  assert.equal(seen.size,210);
  const recycled=await s.call('/api/start',{unlimited:true});
  assert.equal(recycled.body.prompts.length,7);
  assert.equal(recycled.body.mode,'practice');
  s.env.DB.close();
});

test('review stays locked, pause is server-side and practice is separate',async()=>{
  const s=service();const{body:g}=await s.call('/api/start',{});
  assert.equal((await s.call('/api/review?run='+g.runId)).status,403);
  const paused=await s.call('/api/pause',{runId:g.runId,paused:true});assert.ok(paused.body.pausedAt);
  const resumed=await s.call('/api/pause',{runId:g.runId,paused:false});assert.equal(resumed.body.pausedAt,null);assert.ok(resumed.body.roundStart>=g.roundStart);
  const practice=await s.call('/api/start',{practice:true});assert.notEqual(practice.body.runId,g.runId);assert.equal(practice.body.mode,'practice');
  s.env.DB.close();
});
test('expired server windows cannot score late answers or be revived by pausing',async()=>{
  const s=service();const{body:g}=await s.call('/api/start',{});
  s.env.LOCAL_DEVELOPMENT='false';
  await s.env.DB.prepare('UPDATE runs SET round_start=? WHERE id=?').bind(Date.now()-30000,g.runId).run();
  const paused=await s.call('/api/pause',{runId:g.runId,paused:true});assert.equal(paused.body.pausedAt,null);
  const late=await s.call('/api/answer',{runId:g.runId,round:0,answer:'Pommes soufflées',confirm:true,timeout:true});
  assert.equal(late.body.result.score,0);assert.equal(late.body.state.round,1);s.env.DB.close();
});
test('four docs share product facts, full composes all three, config mutations propagate without private keys',()=>{
  const a=documents();assert.equal(Object.keys(a).length,4);
  for(const key of ['/llms.txt','/pricing.md','/models.md'])assert.ok(a['/llms-full.txt'].includes(a[key]));
  const changed=structuredClone(SITE);changed.price.amount=7;changed.price.label='Test pricing';changed.features.push('Isolated capability test');changed.secret='DO_NOT_LEAK';
  const b=documents(changed);assert.ok(b['/pricing.md'].includes('7 USD'));assert.ok(b['/models.md'].includes('Isolated capability test'));assert.ok(b['/llms-full.txt'].includes('Test pricing'));assert.ok(!JSON.stringify(b).includes('DO_NOT_LEAK'));
});
test('five AI destinations share one localized prompt, canonical docs and native link safety',()=>{
  for(const lang of SITE.languages){const links=aiLinks(lang);assert.equal(links.length,5);const q=links.map(a=>new URL(a.href).searchParams.get('q'));assert.equal(new Set(q).size,1);assert.ok(q[0].includes(SITE.origin+'/llms-full.txt'));assert.ok(q[0].includes(lang==='zh'?'用中文回答':'answer in English'));assert.equal(new URL(links.find(a=>a.name==='Google AI Mode').href).searchParams.get('udm'),'50');const html=homePage(lang);assert.ok(html.includes('noopener noreferrer nofollow'));assert.ok(html.includes('original-footer'));assert.ok(html.includes('AI &amp; Agent Docs'));}
});
test('SSR SEO exposes an expandable guide, correct canonical and no crawler-specific cloaking',()=>{
  const html=homePage();assert.ok(html.includes('<h1 aria-label="Krillion Game'));assert.ok(html.includes('<details id="guide"'));assert.ok(html.includes(SITE.origin+'/assets/og.png'));
  const text=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<[^>]+>/g,' '),words=text.match(/[A-Za-z]+(?:[’'-][A-Za-z]+)*/g),density=words.filter(w=>w.toLowerCase()==='krillion').length/words.length;
  assert.ok(words.length>1500);assert.ok(density>.03);assert.ok(!html.includes('googlebot'));
});
test('public docs GET and HEAD are readable UTF-8 and not SPA HTML',async()=>{
  const s=service();for(const path of Object.keys(documents()))for(const method of ['GET','HEAD']){const r=await worker.fetch(new Request('http://localhost:3051'+path,{method}),s.env,{});assert.equal(r.status,200);assert.match(r.headers.get('Content-Type'),/text\/plain; charset=utf-8/);const body=await r.text();if(method==='HEAD')assert.equal(body,'');else{assert.ok(body.startsWith('# OpenKrillion'));assert.ok(!body.includes('<!doctype html>'));}}s.env.DB.close();
});


test('GitHub Pages local API stores unlimited dives and cycles the 210-prompt archive without repeats',async()=>{
  const values=new Map();let clock=Date.parse('2026-12-20T12:00:00Z'),sequence=0;
  const api=createStaticApi({
    read:(key,fallback)=>values.has(key)?structuredClone(values.get(key)):fallback,
    write:(key,value)=>values.set(key,structuredClone(value)),
    now:()=>clock,
    makeId:()=>`local-test-${++sequence}`
  });
  const seen=new Set();
  for(let dive=0;dive<30;dive++){
    const game=await api('start',{unlimited:true});
    assert.equal(game.mode,'practice');
    assert.equal(game.prompts.length,7);
    const saved=values.get('ok:static:run:'+game.runId);
    assert.equal(saved.puzzle.prompts.length,7);
    for(let round=0;round<7;round++){
      const run=values.get('ok:static:run:'+game.runId);
      const prompt=run.puzzle.prompts[round];
      assert.ok(!seen.has(prompt.id),`Prompt repeated before pool exhaustion: ${prompt.id}`);
      seen.add(prompt.id);
      clock=run.roundStart+1;
      const answer=prompt.answers[0].answer;
      const result=await api('answer',{runId:game.runId,round,answer,confirm:true});
      assert.equal(result.result.score>0,true);
      if(round<6){
        await api('next',{runId:game.runId});
        clock=values.get('ok:static:run:'+game.runId).roundStart+1;
      }
    }
    const state=await api('state?run='+encodeURIComponent(game.runId));
    assert.equal(state.completed,true);
    assert.equal(state.results.length,7);
    const review=await api('review?run='+encodeURIComponent(game.runId));
    assert.equal(review.prompts.length,7);
    assert.equal(review.population,0);
  }
  assert.equal(seen.size,210);
  const nextCycle=await api('start',{unlimited:true});
  assert.equal(nextCycle.prompts.length,7);
  assert.equal(nextCycle.mode,'practice');
  assert.equal(nextCycle.prompts.every(prompt=>!seen.has(prompt.id)),false);
  const daily=await api('start',{});
  assert.equal(daily.mode,'daily');
  assert.equal((await api('start',{})).runId,daily.runId);
});


test('archive bank has 210 unique prompts and daily rotation is deterministic',()=>{
  assert.equal(UNLIMITED_BANK.length,210);
  assert.equal(new Set(UNLIMITED_BANK.map(p=>p.id)).size,210);
  assert.ok(UNLIMITED_BANK.every(p=>p.answers.some(a=>a.tier==='krillion')));
  assert.ok(UNLIMITED_BANK.every(p=>new Set(p.answers.map(a=>a.tier)).size>=4));
  const a=dailyPuzzleFor('2026-12-20'),b=dailyPuzzleFor('2026-12-20'),c=dailyPuzzleFor('2026-12-21');
  assert.equal(a.prompts.length,7);
  assert.deepEqual(a.prompts.map(p=>p.id),b.prompts.map(p=>p.id));
  assert.equal(new Set(a.prompts.map(p=>p.id)).size,7);
  assert.notDeepEqual(a.prompts.map(p=>p.id),c.prompts.map(p=>p.id));
  assert.match(a.source,/CC BY 4.0/);
});

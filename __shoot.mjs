import { chromium } from 'playwright';
const [,, phase] = process.argv;
const dir = `/tmp/claude-1000/-home-lucas-dev-web-visaojr-visao-game/5c88fee2-0a49-4fed-8b82-40aa30c0fc9c/scratchpad/shots/${phase}`;
const pages = ['/', '/login', '/signup', '/recover', '/leaderboard', '/sessions', '/me'];
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1100, height: 1400 } });
for (const p of pages) {
  await pg.goto('http://localhost:5199' + p, { waitUntil: 'networkidle' }).catch(()=>{});
  await pg.waitForTimeout(800);
  const name = p === '/' ? 'home' : p.replace(/\//g,'_').replace(/^_/,'');
  await pg.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
  console.log('  shot', name);
}
await b.close();

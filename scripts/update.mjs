// Adds Ronaldo's new goals and Al Nassr's next matches to public/data.json.
// Source: the public feed behind ESPN's website. It is not an official API and can change.
import { readFile, writeFile } from 'node:fs/promises';

const PLAYER = '22774';      // Cristiano Ronaldo
const TEAM = '817';          // Al Nassr. Change this if he moves club.
const FROM = '2026-12-17';   // Goals before this date are already in the base of 991.
const LOOK_BACK_DAYS = 21;
const API = process.env.FEED || 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const FILE = new URL('../public/data.json', import.meta.url);
const STATUS = new URL('../public/status.json', import.meta.url);

const day = d => new Date(d).toISOString().slice(0, 10);
const problems = [];
const warn = m => { problems.push(m); console.log(`::warning::${m}`); };

async function get(path) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(API + path, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      if (i === 2) throw new Error(`${path}: ${e.message}`);
      await new Promise(s => setTimeout(s, 1500 * (i + 1)));
    }
  }
}
const sides = e => {
  const c = e.competitions[0].competitors;
  return { us: c.find(x => x.team.id === TEAM), them: c.find(x => x.team.id !== TEAM) };
};
const friendly = e => /friendly/i.test(`${e.league?.slug} ${e.league?.name} ${e.season?.displayName}`);

const data = JSON.parse(await readFile(FILE, 'utf8'));
const before = JSON.stringify(data);
const total = () => data.goals.reduce((m, g) => Math.max(m, g.n), data.base);
const add = g => {
  if (total() >= 1000) return;
  data.goals.push({ n: total() + 1, ...g });
  console.log(`Goal ${total()} v ${g.vs}, ${g.date}`);
};

// 1. A goal typed into the "Run workflow" form
const { VS, COMP, DATE, COUNT } = process.env;
if (VS?.trim()) {
  const date = DATE?.trim() || day(Date.now());
  const count = Number(COUNT || 1);
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || isNaN(new Date(date)) || date < FROM || date > day(Date.now()))
    throw new Error(`Date must be YYYY-MM-DD, from ${FROM} to today`);
  if (!Number.isInteger(count) || count < 1 || count > 9) throw new Error('Number of goals must be 1 to 9');
  for (let i = 0; i < count; i++) add({ vs: VS.trim().slice(0, 40), comp: (COMP || '').trim().slice(0, 50), date, manual: true });
}

// 2. Goals from finished matches
try {
  const { events = [] } = await get(`/all/teams/${TEAM}/schedule`);
  const since = day(Date.now() - LOOK_BACK_DAYS * 864e5);
  const done = events
    .filter(e => e.competitions?.[0]?.status?.type?.completed && !friendly(e) && day(e.date) >= FROM && day(e.date) >= since)
    .sort((a, b) => a.date.localeCompare(b.date));
  for (const e of done) {
    try {
      const date = day(e.date), { them } = sides(e);
      const board = await get(`/${e.league.slug}/scoreboard?dates=${date.replaceAll('-', '')}`);
      const m = board.events?.find(x => x.id === e.id);
      if (!m) { warn(`${date} v ${them.team.displayName}: not on the scoreboard yet`); continue; }
      const goals = (m.competitions[0].details || []).filter(d => d.scoringPlay && !d.shootout);
      const score = m.competitions[0].competitors.reduce((n, c) => n + Number(c.score), 0);
      // Wait for the full list of scorers rather than record half a match.
      if (goals.length !== score) { warn(`${date} v ${them.team.displayName}: ${score} goals but ${goals.length} scorers listed, waiting`); continue; }
      const his = goals.filter(d => !d.ownGoal && String(d.athletesInvolved?.[0]?.id) === PLAYER);
      const have = data.goals.filter(g => g.date === date).length;
      if (have > his.length) warn(`${date} v ${them.team.displayName}: ${have} recorded but the feed has ${his.length}`);
      for (const d of his.slice(have)) add({ vs: them.team.displayName, comp: e.league.name, date, minute: d.clock?.displayValue });
    } catch (err) { warn(`Match ${e.id}: ${err.message}`); }
  }
} catch (err) { warn(`Results: ${err.message}`); }

// 3. Next matches
try {
  const { events = [] } = await get(`/all/teams/${TEAM}/schedule?fixture=true`);
  const now = Date.now();
  const feed = events
    .filter(e => !e.competitions?.[0]?.status?.type?.completed && !friendly(e) && day(e.date) >= day(now))
    .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6)
    .map(e => {
      const timed = (e.timeValid ?? e.competitions[0].timeValid) !== false;
      return { ...(timed ? { at: new Date(e.date).toISOString() } : { day: day(e.date) }), vs: sides(e).them.team.displayName, comp: e.league.name };
    });
  const on = f => (f.at || f.day).slice(0, 10);
  // Matches added by hand stay until they pass, or until the feed lists that day.
  const manual = data.fixtures.filter(f => f.manual && on(f) >= day(now) && !(f.until && Date.parse(f.until) < now) && !feed.some(x => on(x) === on(f)));
  if (feed.length) data.fixtures = [...manual, ...feed].sort((a, b) => on(a).localeCompare(on(b)));
} catch (err) { warn(`Fixtures: ${err.message}`); }

// Keep goals in match order, numbered from the base, even when one is added late.
data.goals = data.goals.map((g, i) => [g, i]).sort((a, b) => a[0].date.localeCompare(b[0].date) || a[1] - b[1]).map(([g], i) => ({ ...g, n: data.base + 1 + i }));

if (JSON.stringify(data) !== before) await writeFile(FILE, JSON.stringify(data, null, 2) + '\n');
if (!problems.some(p => /^(Results|Match)/.test(p))) await writeFile(STATUS, JSON.stringify({ checked: new Date().toISOString() }));
console.log(`Total ${total()}, ${1000 - total()} to go`);

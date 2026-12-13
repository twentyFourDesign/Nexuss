import fs from 'fs';
import { setup } from './harness.mjs';
const { db, q, as, ok, fails, U, done } = await setup();
const data = JSON.parse(fs.readFileSync(new URL('../../data/history/nigeria-1900.json', import.meta.url), 'utf8'));
const timelines = JSON.parse(fs.readFileSync(new URL('../../data/history/timelines.json', import.meta.url), 'utf8'));
const A = U(1);
await db.exec(`insert into auth.users values ('${A}','a@x.ng')`);

const n = async (where = 'true', who = null) => (await as(who, () => q(`select count(*)::int n from history_entries where ${where}`)))[0].n;
ok((await n('seed_key is not null')) === data.length, `all ${data.length} seeded events are loaded`);
ok((await n()) === data.length, 'signed-out visitors can read every seeded event');
ok((await n(`status <> 'approved' or published_at is null`)) === 0, 'seeded events are approved and published');
ok((await n(`jsonb_array_length(sources) = 0 or exists (select 1 from jsonb_array_elements(sources) s where s->>'url' not like 'https://%')`)) === 0, 'every seeded event has sources with links');
ok((await n('year < 1900')) === 0 && (await n('year = 1900')) > 0, 'events go back to 1900 and no earlier');
ok((await n('month = 10 and day = 1')) === data.filter((e) => e.date.slice(5) === '10-01').length, 'found by day of the year');
ok((await n('recurring and (month is null or day is null)')) === 0, 'yearly observances have a day and month');
ok((await n(`featured and 'big-news' = any(subjects)`)) > 0, 'some events are featured as headlines');

// Named timelines are readable by everyone and match the data.
const tl = await as(null, () => q(`select id from history_timelines order by sort`));
ok(tl.map((r) => r.id).join() === timelines.map((t) => t.id).join(), `all ${timelines.length} timelines are loaded, in order`);
const abacha = timelines.find((t) => t.id === 'abacha-years');
ok((await n(`'abacha-years' = any(timelines)`, null)) === abacha.entries.length, 'a timeline lists exactly its events');
ok(await fails(() => as(A, () => db.query(`insert into history_timelines (id,title,period,summary) values ('mine','Mine','now','x')`))), 'only migrations add timelines');

// Running the seed again updates rows instead of adding copies.
await db.exec(fs.readFileSync(new URL('../migrations/20261218000000_history_seed.sql', import.meta.url), 'utf8'));
ok((await n()) === data.length && (await q(`select count(*)::int n from history_timelines`))[0].n === timelines.length, 'seed can run twice without duplicates');

// The review guard is back on after seeding.
const src = `'[{"title":"National Archives","url":"https://example.org"}]'`;
await as(A, () => db.query(`insert into history_entries (title,category,event_date,sources,status) values ('My suggestion','event','1980-03-22',${src},'approved')`));
ok((await q(`select status from history_entries where title='My suggestion'`))[0].status === 'pending', 'contributors still go through review after the seed');
ok(/source/.test(await fails(() => as(A, () => db.query(`insert into history_entries (title,category) values ('No source here','news')`)))), 'contributors still need a source');
ok(await fails(() => as(A, () => db.query(`update history_entries set title='Changed' where seed_key='ng-1960-independence'`))) || (await q(`select title from history_entries where seed_key='ng-1960-independence'`))[0].title !== 'Changed', 'contributors cannot edit seeded events');
done();

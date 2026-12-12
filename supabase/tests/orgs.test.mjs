import { setup } from './harness.mjs';
const { db, q, as, ok, fails, U, done } = await setup();
const [A, B, C, ADM] = [U(1), U(2), U(3), U(9)]; const T = U(100);
await db.exec(`insert into auth.users values ('${A}','a@x.ng'),('${B}','b@x.ng'),('${C}','c@x.ng'),('${ADM}','adm@x.ng'); insert into app_admins values ('${ADM}');`);
await as(C, () => db.query(`insert into trees (id,name,owner_id) values ($1,'Private family',$2)`, [T, C]));
await as(C, () => db.query(`insert into people (id,tree_id,given_name) values (gen_random_uuid(),$1,'Secret')`, [T]));

const [{ id: O }] = await as(A, () => q(`insert into organizations (name,type,city,founded_year,verification_status) values ('Okoro & Sons Ltd','corporate','Onitsha',1961,'verified') returning id`));
const o = (await q(`select * from organizations where id=$1`, [O]))[0];
ok(o.verification_status === 'unverified' && o.created_by === A, 'cannot self-verify on creation');
ok((await q(`select role from org_members where org_id=$1 and user_id=$2`, [O, A]))[0].role === 'owner', 'creator becomes owner');
ok((await as(null, () => q(`select count(*)::int n from organizations`)))[0].n === 0, 'unverified pages are not public');
await as(A, () => db.query(`update organizations set verification_status='verified' where id=$1`, [O]));
ok((await q(`select verification_status from organizations where id=$1`, [O]))[0].verification_status === 'unverified', 'owner cannot mark verified');
await as(A, () => db.query(`update organizations set reg_number='RC 123456', official_email='info@okorosons.ng', verification_status='pending' where id=$1`, [O]));
ok((await q(`select verification_status from organizations where id=$1`, [O]))[0].verification_status === 'pending', 'owner submits for verification');
ok(/Only Nexuss admins/.test(await fails(() => as(A, () => q(`select verify_org($1,'verified')`, [O])))), 'owner cannot run verification');
ok(/what is missing/.test(await fails(() => as(ADM, () => q(`select verify_org($1,'declined','')`, [O])))), 'declining needs a note');
await as(ADM, () => q(`select verify_org($1,'verified')`, [O]));
ok((await as(null, () => q(`select count(*)::int n from organizations`)))[0].n === 1, 'verified page is public');
await as(A, () => db.query(`update organizations set name='Okoro Holdings' where id=$1`, [O]));
ok((await q(`select verification_status from organizations where id=$1`, [O]))[0].verification_status === 'pending', 'changing legal details needs re-verification');
await as(ADM, () => q(`select verify_org($1,'verified')`, [O]));

// team
await as(A, () => db.query(`insert into org_invites (org_id,code,role) values ($1,'TEAMCODE','contributor')`, [O]));
await as(B, () => q(`select accept_org_invite('teamcode')`));
ok((await q(`select role from org_members where org_id=$1 and user_id=$2`, [O, B]))[0].role === 'contributor', 'joins the team by code');
ok(/already been used/.test(await fails(() => as(C, () => q(`select accept_org_invite('TEAMCODE')`)))), 'team codes work once');
ok(/Contributors write drafts/.test(await fails(() => as(B, () => db.query(`insert into org_posts (org_id,kind,title,status) values ($1,'milestone','First shop opens','published')`, [O])))), 'contributor cannot publish');
const [{ id: P }] = await as(B, () => q(`insert into org_posts (org_id,kind,title,event_date,subjects) values ($1,'memorable_date','First shop opens','1961-03-04','{economy,culture}') returning id`, [O]));
ok((await as(null, () => q(`select count(*)::int n from org_posts`)))[0].n === 0, 'drafts are private');
await as(A, () => db.query(`update org_posts set status='published' where id=$1`, [P]));
ok((await as(null, () => q(`select count(*)::int n from org_posts`)))[0].n === 1, 'published posts are public');
ok(/Only editors/.test(await fails(() => as(B, () => q(`select suggest_org_post($1)`, [P])))), 'contributor cannot suggest to Memorable Dates');
const [{ e: E }] = await as(A, () => q(`select suggest_org_post($1) e`, [P]));
const he = (await q(`select status, org_id, sources, subjects from history_entries where id=$1`, [E]))[0];
ok(he.status === 'pending' && he.org_id === O && he.sources[0].title.includes('Okoro Holdings') && he.subjects.join() === 'economy,culture', 'suggestion enters admin review, credited to the organization');
await as(C, () => db.query(`insert into org_follows (org_id) values ($1)`, [O]));
ok((await as(null, () => q(`select org_follower_count($1) n`, [O])))[0].n === 1, 'followers counted');
ok((await as(A, () => q(`select count(*)::int n from org_follows`)))[0].n === 0, 'who follows is private');
ok(/at least one owner/.test(await fails(() => as(A, () => db.query(`delete from org_members where org_id=$1 and user_id=$2`, [O, A])))), 'organization keeps an owner');

// privacy: organizations get no family tree access
ok((await as(A, () => q(`select count(*)::int n from people`)))[0].n === 0 && (await as(B, () => q(`select count(*)::int n from trees`)))[0].n === 0, 'organization members cannot see family trees');

// proof files
await as(A, () => db.query(`insert into storage.objects (bucket_id,name) values ('org-proofs',$1)`, [`${O}/proof.pdf`]));
ok(await fails(() => as(B, () => db.query(`insert into storage.objects (bucket_id,name) values ('org-proofs',$1)`, [`${O}/x.pdf`]))), 'only owners upload proof');
ok((await as(B, () => q(`select count(*)::int n from storage.objects where bucket_id='org-proofs'`)))[0].n === 0, 'other team members cannot read proof');
ok((await as(ADM, () => q(`select count(*)::int n from storage.objects where bucket_id='org-proofs'`)))[0].n === 1, 'admins read proof');
done();

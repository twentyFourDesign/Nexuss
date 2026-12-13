import { setup } from './harness.mjs';
const { db, q, as, ok, fails, U, done } = await setup();
const [A, B, C] = [U(1), U(2), U(3)]; const [TA, TB] = [U(100), U(101)];
await db.exec(`insert into auth.users values ('${A}','a@x.ng'),('${B}','b@x.ng'),('${C}','c@x.ng')`);
await as(A, () => db.query(`insert into trees (id,name,owner_id) values ($1,'Okafor family',$2)`, [TA, A]));
await as(B, () => db.query(`insert into trees (id,name,owner_id) values ($1,'Okafor of Nsukka',$2)`, [TB, B]));
const LA = U(200), LB = U(201), LIVING = U(202), OTHER = U(203);
await as(A, () => db.query(`insert into people (id,tree_id,given_name,family_name,birth_date,birth_place,is_living) values ($1,$2,'Lawrence','Okafor','1931','Nsukka',false)`, [LA, TA]));
await as(B, () => db.query(`insert into people (id,tree_id,given_name,family_name,birth_date,birth_place,death_date,is_living) values
  ($1,$4,'Lawrence','Okafor','1931-01-15','Nsukka','2004',false), ($2,$4,'Lawrence','Okafor','1931',null,null,true), ($3,$4,'Grace','Okafor','1931',null,null,false)`, [LB, LIVING, OTHER, TB]));

ok((await as(A, () => q(`select * from find_matches($1)`, [TA]))).length === 0, 'no matches until the other family opts in');
await as(B, () => db.query(`update trees set allow_discovery=true where id=$1`, [TB]));
const m = await as(A, () => q(`select * from find_matches($1)`, [TA]));
ok(m.length === 1 && m[0].match_id === LB, 'finds the matching ancestor');
ok(m[0].score === 85 && m[0].birth_year === 1931 && m[0].other_tree === 'Okafor of Nsukka', 'scores name, birth year and birthplace');
ok(!m.some((x) => x.match_id === LIVING), 'never shows living people');
ok(!m.some((x) => x.match_id === OTHER), 'a different first name does not match');
ok((await as(C, () => q(`select * from find_matches($1)`, [TA]))).length === 0, 'outsiders cannot search on behalf of a tree');
ok((await as(A, () => q(`select count(*)::int n from people where tree_id=$1`, [TB])))[0].n === 0, 'matching does not open the other tree');

await as(A, () => db.query(`insert into hint_states (tree_id,hint_key,status) values ($1,'match:'||$2,'dismissed')`, [TA, LB]));
ok((await as(B, () => q(`select count(*)::int n from hint_states`)))[0].n === 0, 'hint choices are private to the tree');

ok(/cannot be contacted/.test(await fails(() => as(A, () => db.query(`insert into connect_requests (from_tree,to_person,message) values ($1,$2,'We think this is our grandfather')`, [TA, LIVING])))), 'cannot contact about a living person');
const [{ id: R }] = await as(A, () => q(`insert into connect_requests (from_tree,to_person,message,from_name) values ($1,$2,'We think this is our grandfather','Ade') returning id`, [TA, LB]));
ok((await as(B, () => q(`select to_tree from connect_requests`)))[0]?.to_tree === TB, 'receiving owner sees the request');
ok((await as(C, () => q(`select count(*)::int n from connect_requests`)))[0].n === 0, 'others do not');
ok(/Only the owner/.test(await fails(() => as(A, () => q(`select answer_connect_request($1,true)`, [R])))), 'sender cannot accept their own request');
const code = (await as(B, () => q(`select answer_connect_request($1,true) c`, [R])))[0].c;
ok(/^[A-Z2-9]{8}$/.test(code), 'accepting makes a view-only invite code');
ok((await as(A, () => q(`select invite_code from connect_requests where id=$1`, [R])))[0].invite_code === code, 'sender can read the code');
await as(A, () => q(`select accept_invite($1)`, [code]));
ok((await as(A, () => q(`select role from tree_members where tree_id=$1 and user_id=$2`, [TB, A])))[0].role === 'viewer', 'sender joins as a viewer');
ok((await as(A, () => q(`select * from find_matches($1)`, [TA]))).length === 0, 'no longer suggested once you are in that tree');
done();

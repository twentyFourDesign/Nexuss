import { setup } from './harness.mjs';
const { db, q, as, ok, fails, U, done } = await setup();
const [A, B, C] = [U(1), U(2), U(3)]; const T = U(100); const P = U(200), P2 = U(201);
await db.exec(`insert into auth.users values ('${A}','ade@x.ng'),('${B}','bola@x.ng'),('${C}','chi@x.ng')`);
await as(A, () => db.query(`insert into trees (id,name,owner_id) values ($1,'Okafor family',$2)`, [T, A]));
await as(A, () => db.query(`insert into people (id,tree_id,given_name) values ($1,$3,'Lawrence'),($2,$3,'Bola')`, [P, P2, T]));

ok(await fails(() => as(B, () => db.query(`insert into tree_invites (tree_id,code) values ($1,'ABCDEFGH')`, [T]))), 'non-owner cannot create invite');
await as(A, () => db.query(`insert into tree_invites (tree_id,code,role) values ($1,'ABCDEFGH','editor')`, [T]));
ok((await as(B, () => q(`select * from preview_invite('abcdefgh')`)))[0]?.tree_name === 'Okafor family', 'invitee previews the tree name');
ok((await as(B, () => q(`select * from people`))).length === 0, 'invitee sees nothing before accepting');
ok((await as(B, () => q(`select accept_invite('abcdefgh') t`)))[0].t === T, 'accept returns the tree');
ok((await as(B, () => q(`select role from tree_members where tree_id=$1 and user_id=$2`, [T, B])))[0].role === 'editor', 'joined as editor');
ok(/already been used/.test(await fails(() => as(C, () => q(`select accept_invite('ABCDEFGH')`)))), 'single-use invite cannot be reused');
await as(A, () => db.query(`insert into tree_invites (tree_id,code,role,expires_at) values ($1,'OLDCODE2','viewer',now()-interval '1 day')`, [T]));
ok(/expired/.test(await fails(() => as(C, () => q(`select accept_invite('OLDCODE2')`)))), 'expired invite refused');
ok(await fails(() => as(A, () => db.query(`insert into tree_invites (tree_id,code,role) values ($1,'OWNERXYZ','owner')`, [T]))), 'cannot invite an owner');

await as(B, () => q(`select claim_person($1)`, [P2]));
ok((await q(`select linked_user_id from people where id=$1`, [P2]))[0].linked_user_id === B, 'member claims their own profile');
ok(/already claimed/.test(await fails(() => as(A, () => q(`select claim_person($1)`, [P2])))), 'cannot claim someone else\'s profile');

ok(/at least one owner/.test(await fails(() => as(A, () => db.query(`update tree_members set role='editor' where user_id=$1`, [A])))), 'last owner cannot demote themselves');
await as(A, () => db.query(`update tree_members set role='viewer' where user_id=$1`, [B]));
ok((await q(`select role from tree_members where user_id=$1`, [B]))[0].role === 'viewer', 'owner changes a role');
ok(await fails(() => as(B, () => db.query(`update tree_members set role='owner' where user_id=$1`, [B]))) || (await q(`select role from tree_members where user_id=$1`, [B]))[0].role === 'viewer', 'member cannot promote themselves');
await as(B, () => db.query(`delete from tree_members where user_id=$1 and tree_id=$2`, [B, T]));
ok((await q(`select count(*)::int n from tree_members where user_id=$1`, [B]))[0].n === 0, 'member can leave');

// media
const M = U(300);
await as(A, () => db.query(`insert into media (id,tree_id,kind,storage_path) values ($1,$2,'photo',$3)`, [M, T, `${T}/${M}.jpg`]));
ok(await fails(() => as(A, () => db.query(`insert into media (id,tree_id,kind,storage_path) values ($1,$2,'photo','elsewhere/x.jpg')`, [U(301), T]))), 'media path must sit in the tree folder');
await as(A, () => db.query(`insert into storage.objects (bucket_id,name) values ('media',$1)`, [`${T}/${M}.jpg`]));
ok((await as(A, () => q(`select count(*)::int n from storage.objects`)))[0].n === 1, 'member reads the file');
ok((await as(C, () => q(`select count(*)::int n from storage.objects`)))[0].n === 0, 'outsider cannot read the file');
ok(await fails(() => as(C, () => db.query(`insert into storage.objects (bucket_id,name) values ('media',$1)`, [`${T}/evil.jpg`]))), 'outsider cannot upload into the tree');
await as(A, () => db.query(`update people set photo_media_id=$1 where id=$2`, [M, P]));
ok((await q(`select photo_media_id from people where id=$1`, [P]))[0].photo_media_id === M, 'profile photo set');
done();

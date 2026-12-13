// Runs the migrations on an in-memory Postgres with small stand-ins for Supabase's auth and storage schemas.
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
const dir = new URL('../migrations/', import.meta.url);

export async function setup() {
  const db = new PGlite();
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true),'')::uuid $$;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
    alter table storage.objects enable row level security;
    create role authenticated; create role anon;
  `);
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(fs.readFileSync(new URL(f, dir), 'utf8'));
  }
  await db.exec(`grant usage on schema auth, storage to authenticated, anon; grant select on auth.users to authenticated;
    grant select, insert, update on storage.objects to authenticated;`);
  const q = async (s, p) => (await db.query(s, p)).rows;
  const as = async (uid, fn) => {
    await db.exec(uid ? `set role authenticated; select set_config('request.uid','${uid}',false)` : `set role anon; select set_config('request.uid','',false)`);
    try { return await fn(); } finally { await db.exec('reset role'); }
  };
  const fails = async (fn) => { try { await fn(); return null; } catch (e) { return e.message; } };
  let failed = 0;
  const ok = (c, m) => { if (!c) { console.log('FAIL', m); failed++; process.exitCode = 1; } else console.log('ok  ', m); };
  const U = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
  return { db, q, as, ok, fails, U, done: () => console.log(failed ? `${failed} failed` : 'all passed') };
}

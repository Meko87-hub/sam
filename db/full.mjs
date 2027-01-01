import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
export async function fullDb(upto = 999) {
  const db = new PGlite();
  await db.exec(`create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now(), phone text, phone_confirmed_at timestamptz, email_confirmed_at timestamptz default now());
    create role anon nologin; create role authenticated nologin; create role service_role nologin;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
    create function auth.role() returns text language sql stable as $$ select 'authenticated'::text $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
    grant usage on schema auth to anon, authenticated; grant execute on all functions in schema auth to anon, authenticated;
    create schema if not exists storage; create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid, metadata jsonb, created_at timestamptz default now());
    create function storage.foldername(n text) returns text[] language sql immutable as $$ select string_to_array(n, '/') $$;
    alter table storage.objects enable row level security;
    create schema if not exists extensions; create schema if not exists realtime; create schema if not exists cron; create schema if not exists net; create schema if not exists vault;`);
  const dir = '/home/claude/sam/db/'; const files = fs.readdirSync(dir).filter(f => /^\d\d-.*\.txt$/.test(f) && +f.slice(0, 2) <= upto && +f.slice(0, 2) > 0).sort();
  const fails = [];
  for (const f of files) { try { await db.exec(fs.readFileSync(dir + f, 'utf8')); } catch (e) { fails.push(f + ': ' + e.message.slice(0, 110)); } }
  return { db, fails, files };
}
if (process.argv[1].endsWith('full.mjs')) { const r = await fullDb(93); console.log('файлов', r.files.length, 'не прошли', r.fails.length); r.fails.slice(0, 25).forEach(x => console.log(' -', x)); }

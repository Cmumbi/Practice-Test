import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, expect, test } from 'vitest';

const db = new PGlite();
const [a, b] = ['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b'];
let project: string;
const as = async (id: string) => {
  await db.exec(`reset role; select set_config('test.uid','${id}',false); set role authenticated`);
};
beforeAll(async () => {
  // Minimal stand-ins for what Supabase provides
  await db.exec(`create role anon; create role authenticated;
    create schema auth; create table auth.users(id uuid primary key, email text);
    create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    create schema storage;
    create table storage.buckets(id text, name text, public bool, file_size_limit int, allowed_mime_types text[]);
    create table storage.objects(bucket_id text, name text, owner_id text); alter table storage.objects enable row level security;
    create function storage.foldername(n text) returns text[] language sql as $$select string_to_array(n,'/')$$;
    grant usage on schema auth, storage to authenticated; grant all on storage.objects to authenticated;`);
  await db.exec(readFileSync('supabase/migrations/001_init.sql', 'utf8'));
  await db.exec(`insert into auth.users values('${a}','a@x.com'),('${b}','b@x.com')`);
  await as(a);
  project = (await db.query<{ id: string }>(`insert into projects(name) values('P') returning id`)).rows[0].id;
  await db.exec(`insert into tasks(project_id,title) values('${project}','T');
    insert into documents(project_id,name,path,size,mime) values('${project}','f.pdf','${project}/f.pdf',1,'application/pdf');
    insert into storage.objects values('documents','${project}/f.pdf','${a}')`);
});

test('non-member cannot read or write protected data', async () => {
  await as(b);
  for (const t of ['projects', 'tasks', 'documents', 'project_members', 'storage.objects'])
    expect((await db.query(`select * from ${t}`)).rows).toHaveLength(0);
  await expect(db.exec(`insert into tasks(project_id,title) values('${project}','x')`)).rejects.toThrow();
  await expect(db.query(`select add_member('${project}','b@x.com')`)).rejects.toThrow();
});
test('assignment to a non-member is rejected', async () => {
  await as(a);
  await expect(db.exec(`update tasks set assignee_id='${b}'`)).rejects.toThrow();
});
test('member gains access, cannot take ownership, and is unassigned on removal', async () => {
  await as(a);
  await db.query(`select add_member('${project}','b@x.com')`);
  await db.exec(`update tasks set assignee_id='${b}'`);
  await as(b);
  expect((await db.query('select * from tasks')).rows).toHaveLength(1);
  await expect(db.exec(`update projects set owner_id='${b}'`)).rejects.toThrow();
  await as(a);
  await db.exec(`delete from project_members where user_id='${b}'`);
  expect((await db.query<{ assignee_id: null }>('select assignee_id from tasks')).rows[0].assignee_id).toBeNull();
});

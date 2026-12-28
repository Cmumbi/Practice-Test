'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUser, supabase } from '@/lib/server';

const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
function done(path: string, error?: { code?: string } | null, message?: string): never {
  if (error) {
    const known: Record<string, string> = { '23505': 'That person is already a member.', P0002: 'No registered user has that email.',
      '42501': 'You do not have permission to do that.', '23514': 'Please check the values you entered.', '23503': 'The assignee must be a project member.' };
    redirect(`${path}?error=${encodeURIComponent(message ?? known[error.code ?? ''] ?? 'Something went wrong. Please try again.')}`);
  }
  revalidatePath(path);
  redirect(path);
}

export async function signIn(f: FormData) {
  const db = await supabase();
  const creds = { email: str(f, 'email'), password: String(f.get('password')) };
  if (f.get('mode') === 'register') {
    const { data, error } = await db.auth.signUp(creds);
    if (data.session) redirect('/');
    done('/login', error ?? {}, error ? 'Could not register. Use a valid email and at least 8 characters.' : 'Check your email to confirm, then log in.');
  }
  const { error } = await db.auth.signInWithPassword(creds);
  if (error) done('/login', error, 'Incorrect email or password.');
  redirect('/');
}
export async function signOut() {
  await (await supabase()).auth.signOut();
  redirect('/login');
}
export async function saveProject(f: FormData) {
  const { db } = await requireUser();
  const id = str(f, 'id');
  const row = { name: str(f, 'name'), description: str(f, 'description'), status: str(f, 'status') };
  const { data, error } = id
    ? await db.from('projects').update(row).eq('id', id).select('id').single()
    : await db.from('projects').insert(row).select('id').single();
  done(data ? `/projects/${data.id}` : id ? `/projects/${id}` : '/', error);
}
export async function addMember(f: FormData) {
  const { db } = await requireUser();
  const p = str(f, 'project');
  const { error } = await db.rpc('add_member', { p, member_email: str(f, 'email') });
  done(`/projects/${p}`, error);
}
export async function removeMember(f: FormData) {
  const { db } = await requireUser();
  const p = str(f, 'project');
  const { error } = await db.from('project_members').delete().eq('project_id', p).eq('user_id', str(f, 'user'));
  done(`/projects/${p}`, error);
}
export async function saveTask(f: FormData) {
  const { db } = await requireUser();
  const p = str(f, 'project'), id = str(f, 'id');
  const row = { title: str(f, 'title'), status: str(f, 'status'), priority: str(f, 'priority'),
    due_date: str(f, 'due_date') || null, assignee_id: str(f, 'assignee_id') || null };
  const { error } = id
    ? await db.from('tasks').update(row).eq('id', id).select('id').single()
    : await db.from('tasks').insert({ ...row, project_id: p });
  done(`/projects/${p}`, error);
}
export async function deleteTask(f: FormData) {
  const { db } = await requireUser();
  const { error } = await db.from('tasks').delete().eq('id', str(f, 'id')).select('id').single();
  done(`/projects/${str(f, 'project')}`, error, 'Only the task creator or project owner can delete it.');
}
export async function recordDocument(doc: { project_id: string; name: string; path: string; size: number; mime: string }) {
  const { db } = await requireUser();
  const { error } = await db.from('documents').insert(doc);
  if (error) return false;
  revalidatePath(`/projects/${doc.project_id}`);
  return true;
}
export async function deleteDocument(f: FormData) {
  const { db, user } = await requireUser();
  const page = `/projects/${str(f, 'project')}`;
  const { data: d } = await db.from('documents').select('id,path,uploaded_by,projects(owner_id)').eq('id', str(f, 'id')).single();
  const owner = (d?.projects as unknown as { owner_id: string } | null)?.owner_id;
  if (!d || (d.uploaded_by !== user.id && owner !== user.id)) done(page, {}, 'Only the uploader or project owner can delete it.');
  const removed = await db.storage.from('documents').remove([d.path]);
  if (removed.error) done(page, {}, 'The file could not be deleted.');
  const { error } = await db.from('documents').delete().eq('id', d.id);
  done(page, error);
}

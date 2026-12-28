import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isOverdue } from '@/lib/overdue';
import { requireUser } from '@/lib/server';
import { addMember, deleteDocument, deleteTask, removeMember, saveTask } from '../../actions';
import ProjectForm from '../../project-form';
import Upload from '../../upload';

type Member = { user_id: string; role: string; profiles: { email: string } };
type Task = { id: string; title: string; status: string; priority: string; due_date: string | null; assignee_id: string | null };

function TaskForm({ project, members, t }: { project: string; members: Member[]; t?: Task }) {
  return (
    <form action={saveTask}>
      <input type="hidden" name="project" value={project} /><input type="hidden" name="id" value={t?.id ?? ''} />
      <input name="title" placeholder="Task title" defaultValue={t?.title} maxLength={200} required />
      <select name="status" defaultValue={t?.status}>{['To Do', 'In Progress', 'Completed'].map((s) => <option key={s}>{s}</option>)}</select>
      <select name="priority" defaultValue={t?.priority ?? 'Medium'}>{['Low', 'Medium', 'High'].map((s) => <option key={s}>{s}</option>)}</select>
      <input type="date" name="due_date" defaultValue={t?.due_date ?? ''} />
      <select name="assignee_id" defaultValue={t?.assignee_id ?? ''}>
        <option value="">Unassigned</option>
        {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.profiles.email}</option>)}
      </select>
      <button>{t ? 'Save' : 'Add task'}</button>
    </form>
  );
}

export default async function Project({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { db, user } = await requireUser();
  const { id } = await params;
  const { error } = await searchParams;
  const { data: p } = await db.from('projects').select('*').eq('id', id).single();
  if (!p) notFound();
  const [m, t, d] = await Promise.all([
    db.from('project_members').select('user_id,role,profiles(email)').eq('project_id', id),
    db.from('tasks').select('*').eq('project_id', id).order('due_date'),
    db.from('documents').select('*,profiles(email)').eq('project_id', id).order('created_at'),
  ]);
  if (m.error || t.error || d.error) throw new Error('load failed');
  const members = m.data as unknown as Member[];
  const owner = p.owner_id === user.id;
  return (
    <>
      <Link href="/">← Dashboard</Link>
      <h1>{p.name}</h1>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <section>{owner ? <ProjectForm p={p} /> : <p>{p.status} · {p.description}</p>}</section>
      <section>
        <h2>Members</h2>
        {members.map((x) => (
          <form key={x.user_id} action={removeMember}>
            <input type="hidden" name="project" value={id} /><input type="hidden" name="user" value={x.user_id} />
            <span>{x.profiles.email} ({x.role})</span>
            {owner && x.role !== 'owner' && <button>Remove</button>}
          </form>
        ))}
        {owner && <form action={addMember}><input type="hidden" name="project" value={id} /><input type="email" name="email" placeholder="Registered user's email" required /><button>Add member</button></form>}
      </section>
      {[false, true].map((done) => (
        <section key={String(done)}>
          <h2>{done ? 'Completed' : 'Outstanding'} tasks</h2>
          {(t.data as Task[]).filter((x) => (x.status === 'Completed') === done).map((x) => (
            <div key={x.id} className="space-y-1 border-t border-slate-200 pt-2">
              {isOverdue(x) && <strong className="text-red-700">Overdue</strong>}
              <TaskForm project={id} members={members} t={x} />
              <form action={deleteTask}><input type="hidden" name="project" value={id} /><input type="hidden" name="id" value={x.id} /><button className="bg-slate-500">Delete</button></form>
            </div>
          ))}
        </section>
      ))}
      <section><h2>New task</h2><TaskForm project={id} members={members} /></section>
      <section>
        <h2>Documents</h2>
        {d.data.map((x) => (
          <form key={x.id} action={deleteDocument}>
            <input type="hidden" name="project" value={id} /><input type="hidden" name="id" value={x.id} />
            <a href={`/download/${x.id}`}>{x.name}</a>
            <span className="text-sm">{Math.ceil(x.size / 1024)} KB · {x.profiles?.email} · {x.created_at.slice(0, 10)}</span>
            {(owner || x.uploaded_by === user.id) && <button className="bg-slate-500">Delete</button>}
          </form>
        ))}
        <Upload project={id} />
      </section>
    </>
  );
}

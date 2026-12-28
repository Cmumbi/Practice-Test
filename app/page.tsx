import Link from 'next/link';
import { isOverdue } from '@/lib/overdue';
import { requireUser } from '@/lib/server';
import { signOut } from './actions';
import ProjectForm from './project-form';

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { db, user } = await requireUser();
  const { error } = await searchParams;
  const [projects, tasks] = await Promise.all([
    db.from('projects').select('id,name,status').order('created_at', { ascending: false }),
    db.from('tasks').select('status,due_date'),
  ]);
  if (projects.error || tasks.error) throw new Error('load failed');
  const metrics = {
    Projects: projects.data.length,
    'Active projects': projects.data.filter((p) => p.status === 'Active').length,
    'Outstanding tasks': tasks.data.filter((t) => t.status !== 'Completed').length,
    'Completed tasks': tasks.data.filter((t) => t.status === 'Completed').length,
    'Overdue tasks': tasks.data.filter((t) => isOverdue(t)).length,
  };
  return (
    <>
      <form action={signOut} className="justify-between"><h1>Dashboard</h1><span>{user.email} <button>Log out</button></span></form>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {Object.entries(metrics).map(([k, v]) => <section key={k}><p className="text-sm">{k}</p><p className="text-3xl font-bold">{v}</p></section>)}
      </div>
      <section><h2>New project</h2><ProjectForm /></section>
      <section>
        <h2>Your projects</h2>
        {!projects.data.length && <p>No projects yet.</p>}
        <ul>{projects.data.map((p) => <li key={p.id}><Link href={`/projects/${p.id}`}>{p.name}</Link> · {p.status}</li>)}</ul>
      </section>
    </>
  );
}

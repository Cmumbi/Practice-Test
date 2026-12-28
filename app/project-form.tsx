import { saveProject } from './actions';

export default function ProjectForm({ p }: { p?: { id: string; name: string; description: string; status: string } }) {
  return (
    <form action={saveProject}>
      <input type="hidden" name="id" value={p?.id ?? ''} />
      <input name="name" placeholder="Project name" defaultValue={p?.name} maxLength={120} required />
      <input name="description" placeholder="Description" defaultValue={p?.description} />
      <select name="status" defaultValue={p?.status}>{['Not Started', 'Active', 'Completed'].map((s) => <option key={s}>{s}</option>)}</select>
      <button>{p ? 'Save' : 'Create project'}</button>
    </form>
  );
}

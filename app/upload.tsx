'use client';
import { createBrowserClient } from '@supabase/ssr';
import { useState } from 'react';
import { recordDocument } from './actions';

const types: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export default function Upload({ project }: { project: string }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function upload(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    input.value = '';
    const ext = file.name.split('.').pop()!.toLowerCase();
    if (!types[ext] || file.type !== types[ext]) return setMsg('Use a PDF, DOCX, XLSX, PNG or JPG file.');
    if (!file.size || file.size > 10 * 1024 * 1024) return setMsg('Files must be between 1 byte and 10 MB.');
    setBusy(true); setMsg('Uploading…');
    const store = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!).storage.from('documents');
    const path = `${project}/${crypto.randomUUID()}.${ext}`;
    try {
      const { error } = await store.upload(path, file, { contentType: file.type });
      if (error) throw error;
      if (!(await recordDocument({ project_id: project, name: file.name, path, size: file.size, mime: file.type }))) {
        await store.remove([path]);
        throw new Error();
      }
      setMsg('Uploaded.');
    } catch { setMsg('Upload failed. Please try again.'); }
    setBusy(false);
  }
  return (
    <div>
      <input type="file" disabled={busy} accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg" onChange={(e) => upload(e.target)} />
      <p role="status">{msg}</p>
    </div>
  );
}

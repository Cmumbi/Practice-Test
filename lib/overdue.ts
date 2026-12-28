export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date());
export const isOverdue = (t: { status: string; due_date: string | null }, now = today()) =>
  t.status !== 'Completed' && !!t.due_date && t.due_date < now;

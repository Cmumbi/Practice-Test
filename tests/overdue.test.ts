import { expect, test } from 'vitest';
import { isOverdue } from '../lib/overdue';

test('only incomplete tasks past their due date are overdue', () => {
  const now = '2026-12-28';
  expect(isOverdue({ status: 'To Do', due_date: '2026-12-27' }, now)).toBe(true);
  expect(isOverdue({ status: 'To Do', due_date: now }, now)).toBe(false);
  expect(isOverdue({ status: 'Completed', due_date: '2026-01-01' }, now)).toBe(false);
  expect(isOverdue({ status: 'To Do', due_date: null }, now)).toBe(false);
});

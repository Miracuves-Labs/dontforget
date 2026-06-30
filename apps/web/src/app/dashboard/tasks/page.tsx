import { Suspense } from 'react';
import TasksView from './tasks-view';

export default function TasksPage() {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <TasksView />
    </Suspense>
  );
}

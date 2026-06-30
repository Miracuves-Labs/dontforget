'use client';

import { useEffect, useState, FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';

interface Task {
  id: string;
  content: string;
  completed: boolean;
  priority: number;
  listId: string;
}

interface List {
  id: string;
  name: string;
  emoji?: string;
}

export default function TasksView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const listId = searchParams.get('listId');

  const [tasks, setTasks] = useState<Task[]>([]);
  const [lists, setLists] = useState<List[]>([]);
  const [selectedList, setSelectedList] = useState(listId || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newTaskContent, setNewTaskContent] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.replace('/');
      return;
    }

    api.getLists()
      .then((result) => {
        if (result.success && result.data) {
          setLists(result.data);
          if (!listId && result.data.length > 0) {
            setSelectedList(result.data[0].id);
          }
        }
      })
      .catch(() => {});

    if (selectedList) {
      loadTasks(selectedList);
    } else {
      setLoading(false);
    }
  }, [selectedList, listId, router]);

  const loadTasks = (listId: string) => {
    setLoading(true);
    api.getTasks(listId)
      .then((result) => {
        if (result.success && result.data) {
          setTasks(result.data);
        }
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Failed to load tasks'))
      .finally(() => setLoading(false));
  };

  async function handleCreateTask(e: FormEvent) {
    e.preventDefault();
    if (!newTaskContent.trim() || !selectedList) return;

    setCreating(true);
    try {
      const result = await api.createTask({
        listId: selectedList,
        content: newTaskContent.trim(),
        priority: 1,
      });

      if (result.success && result.data) {
        setTasks([result.data, ...tasks]);
        setNewTaskContent('');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create task');
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleTask(task: Task) {
    try {
      const updated = await api.updateTask(task.id, { completed: !task.completed });
      if (updated.success && updated.data) {
        setTasks((prev) => prev.map((t) => (t.id === updated.data.id ? updated.data : t)));
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update task');
    }
  }

  async function handleDeleteTask(id: string) {
    if (!confirm('Delete this task?')) return;

    try {
      await api.deleteTask(id);
      setTasks(tasks.filter((t) => t.id !== id));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete task');
    }
  }

  if (loading) return <div style={styles.container}><p>Loading…</p></div>;
  if (error && tasks.length === 0) return <div style={styles.container}><p style={styles.error}>{error}</p></div>;

  const currentList = lists.find((l) => l.id === selectedList);

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <button onClick={() => router.back()} style={styles.backButton}>← Back</button>
          <div>
            <h1 style={styles.title}>{currentList?.name || 'Tasks'}</h1>
            <p style={styles.subtitle}>{tasks.length} task{tasks.length !== 1 ? 's' : ''}</p>
          </div>
        </div>
      </header>

      {error && (
        <div style={styles.errorBanner}>
          <p>{error}</p>
          <button onClick={() => setError('')} style={styles.closeError}>×</button>
        </div>
      )}

      <form onSubmit={handleCreateTask} style={styles.createForm}>
        <input
          type="text"
          placeholder="Add a task..."
          value={newTaskContent}
          onChange={(e) => setNewTaskContent(e.target.value)}
          style={styles.taskInput}
        />
        <button type="submit" disabled={creating || !newTaskContent.trim()} style={styles.addButton}>
          {creating ? 'Adding...' : 'Add'}
        </button>
      </form>

      {tasks.length === 0 ? (
        <div style={styles.emptyState}>
          <p style={styles.emptyText}>No tasks yet. Add your first task above!</p>
        </div>
      ) : (
        <ul style={styles.taskList}>
          {tasks.map((task) => (
            <li key={task.id} style={styles.taskItem}>
              <label style={styles.taskLabel}>
                <input
                  type="checkbox"
                  checked={task.completed}
                  onChange={() => void handleToggleTask(task)}
                  style={styles.checkbox}
                />
                <span style={{ ...styles.taskContent, textDecoration: task.completed ? 'line-through' : 'none', color: task.completed ? '#9ca3af' : '#1a1a2e' }}>
                  {task.content}
                </span>
              </label>
              <button
                onClick={() => handleDeleteTask(task.id)}
                style={styles.deleteButton}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: '600px',
    margin: '0 auto',
    padding: '24px 16px',
  },
  header: {
    marginBottom: '24px',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  },
  backButton: {
    padding: '8px 16px',
    background: '#f3f4f6',
    color: '#374151',
    border: 'none',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '500',
    cursor: 'pointer',
  },
  title: {
    margin: '0 0 4px',
    fontSize: '24px',
    fontWeight: 'bold',
    color: '#1a1a2e',
  },
  subtitle: {
    margin: 0,
    fontSize: '14px',
    color: '#666',
  },
  errorBanner: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 16px',
    background: '#fef2f2',
    border: '1px solid #fecaca',
    borderRadius: '8px',
    marginBottom: '16px',
  },
  closeError: {
    background: 'none',
    border: 'none',
    fontSize: '20px',
    cursor: 'pointer',
    color: '#ef4444',
  },
  createForm: {
    display: 'flex',
    gap: '12px',
    marginBottom: '24px',
  },
  taskInput: {
    flex: 1,
    padding: '12px 16px',
    border: '1px solid #d1d5db',
    borderRadius: '8px',
    fontSize: '16px',
    outline: 'none',
  },
  addButton: {
    padding: '12px 24px',
    background: '#6366f1',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '16px',
    fontWeight: '600',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  emptyState: {
    textAlign: 'center',
    padding: '48px 16px',
  },
  emptyText: {
    fontSize: '16px',
    color: '#666',
  },
  taskList: {
    listStyle: 'none',
    padding: 0,
    margin: 0,
  },
  taskItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 16px',
    background: 'white',
    borderRadius: '8px',
    marginBottom: '8px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
  },
  taskLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    cursor: 'pointer',
    flex: 1,
  },
  checkbox: {
    width: '20px',
    height: '20px',
    accentColor: '#6366f1',
  },
  taskContent: {
    fontSize: '16px',
    transition: 'all 0.2s',
  },
  deleteButton: {
    padding: '6px 12px',
    background: '#fee2e2',
    color: '#ef4444',
    border: 'none',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: '500',
    cursor: 'pointer',
  },
};
'use client';

import { useEffect, useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';

interface List {
  id: string;
  name: string;
  description?: string;
  color?: string;
  emoji?: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const [lists, setLists] = useState<List[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');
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
        }
      })
      .catch(() => setError('Failed to load lists'))
      .finally(() => setLoading(false));
  }, [router]);

  async function handleCreateList(e: FormEvent) {
    e.preventDefault();
    if (!newListName.trim()) return;

    setCreating(true);
    try {
      const result = await api.createList({
        name: newListName.trim(),
        description: newListDesc.trim() || undefined,
        color: ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#3b82f6'][Math.floor(Math.random() * 5)],
      });

      if (result.success && result.data) {
        setLists([...lists, result.data]);
        setNewListName('');
        setNewListDesc('');
        setShowCreate(false);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create list');
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteList(id: string) {
    if (!confirm('Are you sure you want to delete this list?')) return;

    try {
      await api.deleteList(id);
      setLists(lists.filter((l) => l.id !== id));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete list');
    }
  }

  if (loading) {
    return (
      <div style={styles.dashboard}>
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <div style={styles.dashboard}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.heading}>My Lists</h1>
          <p style={styles.subheading}>Organize your tasks and reminders</p>
        </div>
        <button onClick={() => setShowCreate(true)} style={styles.createButton}>
          + New List
        </button>
      </header>

      {error && (
        <div style={styles.errorBanner}>
          <p>{error}</p>
          <button onClick={() => setError('')} style={styles.closeError}>×</button>
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreateList} style={styles.createForm}>
          <h3 style={styles.formTitle}>Create New List</h3>
          <input
            type="text"
            placeholder="List name..."
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            style={styles.input}
          />
          <input
            type="text"
            placeholder="Description (optional)"
            value={newListDesc}
            onChange={(e) => setNewListDesc(e.target.value)}
            style={styles.input}
          />
          <div style={styles.formActions}>
            <button type="button" onClick={() => setShowCreate(false)} style={styles.cancelButton}>
              Cancel
            </button>
            <button type="submit" disabled={creating || !newListName.trim()} style={styles.submitButton}>
              {creating ? 'Creating...' : 'Create List'}
            </button>
          </div>
        </form>
      )}

      {lists.length === 0 ? (
        <div style={styles.emptyState}>
          <p style={styles.emptyText}>No lists yet. Create your first list to get started!</p>
        </div>
      ) : (
        <div style={styles.grid}>
          {lists.map((list) => (
            <Link href={`/dashboard/tasks?listId=${list.id}`} key={list.id} style={styles.listCard}>
              <div style={{ ...styles.listHeader, borderColor: list.color || '#6366f1' }}>
                <span style={styles.emoji}>{list.emoji || '📋'}</span>
                <h3 style={styles.listName}>{list.name}</h3>
              </div>
              {list.description && <p style={styles.listDesc}>{list.description}</p>}
              <div style={styles.listFooter}>
                <span style={styles.taskCount}>View tasks →</span>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    handleDeleteList(list.id);
                  }}
                  style={styles.deleteButton}
                >
                  Delete
                </button>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  dashboard: {
    maxWidth: '1200px',
    margin: '0 auto',
    padding: '32px 16px',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '32px',
  },
  heading: {
    margin: '0 0 8px',
    fontSize: '32px',
    fontWeight: 'bold',
    color: '#1a1a2e',
  },
  subheading: {
    margin: 0,
    fontSize: '14px',
    color: '#666',
  },
  createButton: {
    padding: '12px 24px',
    background: '#6366f1',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '16px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  errorBanner: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 16px',
    background: '#fef2f2',
    border: '1px solid #fecaca',
    borderRadius: '8px',
    marginBottom: '24px',
  },
  closeError: {
    background: 'none',
    border: 'none',
    fontSize: '20px',
    cursor: 'pointer',
    color: '#ef4444',
  },
  createForm: {
    background: 'white',
    padding: '24px',
    borderRadius: '12px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
    marginBottom: '24px',
  },
  formTitle: {
    margin: '0 0 16px',
    fontSize: '18px',
    fontWeight: '600',
    color: '#1a1a2e',
  },
  input: {
    width: '100%',
    padding: '12px 16px',
    border: '1px solid #d1d5db',
    borderRadius: '8px',
    fontSize: '16px',
    marginBottom: '12px',
    outline: 'none',
    boxSizing: 'border-box',
  },
  formActions: {
    display: 'flex',
    gap: '12px',
    justifyContent: 'flex-end',
  },
  cancelButton: {
    padding: '12px 24px',
    background: '#f3f4f6',
    color: '#374151',
    border: 'none',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '500',
    cursor: 'pointer',
  },
  submitButton: {
    padding: '12px 24px',
    background: '#6366f1',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  emptyState: {
    textAlign: 'center',
    padding: '64px 16px',
  },
  emptyText: {
    fontSize: '16px',
    color: '#666',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
    gap: '20px',
  },
  listCard: {
    background: 'white',
    borderRadius: '12px',
    padding: '20px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
    textDecoration: 'none',
    color: 'inherit',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  listHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    paddingBottom: '12px',
    borderBottom: '2px solid',
  },
  emoji: {
    fontSize: '24px',
  },
  listName: {
    margin: 0,
    fontSize: '18px',
    fontWeight: '600',
    color: '#1a1a2e',
  },
  listDesc: {
    margin: 0,
    fontSize: '14px',
    color: '#666',
    lineHeight: '1.5',
  },
  listFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: '12px',
    borderTop: '1px solid #f3f4f6',
    marginTop: 'auto',
  },
  taskCount: {
    fontSize: '14px',
    color: '#6366f1',
    fontWeight: '500',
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
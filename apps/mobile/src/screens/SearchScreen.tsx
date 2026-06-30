import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  Platform,
} from 'react-native';
import dayjs from 'dayjs';
import { API_BASE_URL } from '../services/api';
import { SyncService } from '../services/SyncService';
import { useAuth } from '../contexts/AuthContext';
import type { RootStackScreenProps } from '../navigation/types';

// ─── Types ───────────────────────────────────────────────────────────────────

interface SearchTask {
  id: string;
  content: string;
  notes: string | null;
  dueDate: string | null;
  priority: number | null;
  listId: string;
  listName: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getDueDateChip(dueDate: string | null): { label: string; color: string } | null {
  if (!dueDate) {return null;}
  const today = dayjs().startOf('day');
  const due = dayjs(dueDate).startOf('day');
  const diff = due.diff(today, 'day');
  if (diff < 0) {return { label: 'Overdue', color: '#ef4444' };}
  if (diff === 0) {return { label: 'Today', color: '#f97316' };}
  if (diff === 1) {return { label: 'Tomorrow', color: '#3b82f6' };}
  return { label: `${diff}d`, color: '#6b7280' };
}

/** Case-insensitive substring match on task content and notes. */
function matchesQuery(task: SearchTask, query: string): boolean {
  const q = query.toLowerCase();
  return (
    task.content.toLowerCase().includes(q) ||
    (task.notes?.toLowerCase().includes(q) ?? false)
  );
}

/** Deduplicate tasks by id, preferring server results (which include listName). */
function mergeResults(local: SearchTask[], server: SearchTask[]): SearchTask[] {
  const map = new Map<string, SearchTask>();
  for (const t of local) {map.set(t.id, t);}
  for (const t of server) {map.set(t.id, t);} // server wins on conflict
  return Array.from(map.values());
}

// ─── Component ───────────────────────────────────────────────────────────────

export const SearchScreen = ({ navigation }: RootStackScreenProps<'Search'>) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchTask[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [allLocalTasks, setAllLocalTasks] = useState<SearchTask[]>([]);

  const { token } = useAuth();
  const syncService = SyncService.getInstance();
  const inputRef = useRef<TextInput>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Focus the input on mount
  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 100);
    return () => clearTimeout(timer);
  }, []);

  // Load local tasks once on mount for fast in-memory search
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const syncResult = await syncService.pullSync();
        if (cancelled || !syncResult.success) {return;}

        const rawTasks: Array<{
          id: string;
          content?: string;
          title?: string;
          notes?: string | null;
          dueDate?: string | null;
          priority?: number | null;
          listId?: string;
          listName?: string;
        }> = syncResult.data?.tasks ?? [];

        const mapped: SearchTask[] = rawTasks.map((t) => ({
          id: t.id,
          content: t.content ?? t.title ?? 'Untitled',
          notes: t.notes ?? null,
          dueDate: t.dueDate ?? null,
          priority: t.priority ?? null,
          listId: t.listId ?? '',
          listName: t.listName ?? '',
        }));

        setAllLocalTasks(mapped);
      } catch {
        // non-critical; search will fall back to server only
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const performSearch = useCallback(
    async (q: string) => {
      const trimmed = q.trim();

      if (trimmed.length < 2) {
        setResults([]);
        setIsSearching(false);
        return;
      }

      setIsSearching(true);

      // 1. Local in-memory search
      const localResults = allLocalTasks.filter((t) => matchesQuery(t, trimmed));

      // 2. Server FTS search (best-effort)
      let serverResults: SearchTask[] = [];
      if (token) {
        try {
          const response = await fetch(
            `${API_BASE_URL}/search?q=${encodeURIComponent(trimmed.slice(0, 200))}`,
            {
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
            },
          );
          if (response.ok) {
            const body = await response.json() as { tasks?: SearchTask[] };
            serverResults = body.tasks ?? [];
          }
        } catch {
          // Network unavailable — fall back to local only
        }
      }

      setResults(mergeResults(localResults, serverResults));
      setIsSearching(false);
    },
    [allLocalTasks, token],
  );

  // Debounce search on query change
  useEffect(() => {
    if (debounceRef.current) {clearTimeout(debounceRef.current);}
    debounceRef.current = setTimeout(() => {
      void performSearch(query);
    }, 300);
    return () => {
      if (debounceRef.current) {clearTimeout(debounceRef.current);}
    };
  }, [query, performSearch]);

  // ─── Render helpers ────────────────────────────────────────────────────────

  const renderItem = ({ item }: { item: SearchTask }) => {
    const chip = getDueDateChip(item.dueDate);
    return (
      <TouchableOpacity
        style={styles.resultRow}
        activeOpacity={0.7}
        onPress={() => navigation.navigate('TaskDetail', { taskId: item.id })}
      >
        <View style={styles.resultMain}>
          <Text style={styles.resultTitle} numberOfLines={1}>
            {item.content}
          </Text>
          {!!item.listName && (
            <Text style={styles.resultList} numberOfLines={1}>
              {item.listName}
            </Text>
          )}
        </View>
        {chip && (
          <View style={[styles.chip, { backgroundColor: chip.color + '1a' }]}>
            <Text style={[styles.chipText, { color: chip.color }]}>{chip.label}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const showEmpty = !isSearching && query.trim().length >= 2 && results.length === 0;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backArrow}>‹</Text>
        </TouchableOpacity>
        <TextInput
          ref={inputRef}
          style={styles.searchInput}
          placeholder="Search tasks…"
          placeholderTextColor="#9ca3af"
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
        />
        {isSearching && <ActivityIndicator size="small" color="#6366f1" style={styles.spinner} />}
      </View>

      {/* Results */}
      <FlatList<SearchTask>
        data={results}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          showEmpty ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No results for "{query.trim()}"</Text>
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
};

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  backArrow: {
    color: '#fff',
    fontSize: 32,
    lineHeight: 34,
  },
  backButton: {
    marginRight: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chip: {
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  container: {
    backgroundColor: '#f8fafc',
    flex: 1,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyText: {
    color: '#9ca3af',
    fontSize: 16,
    textAlign: 'center',
  },
  header: {
    alignItems: 'center',
    backgroundColor: '#6366f1',
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingTop: Platform.OS === 'android' ? 20 : 8,
    paddingVertical: Platform.OS === 'ios' ? 8 : 12,
  },
  listContent: {
    paddingBottom: 40,
    paddingTop: 8,
  },
  resultList: {
    color: '#6b7280',
    fontSize: 13,
    marginTop: 2,
  },
  resultMain: {
    flex: 1,
    marginRight: 10,
  },
  resultRow: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderBottomColor: '#e5e7eb',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  resultTitle: {
    color: '#1f2937',
    fontSize: 16,
    fontWeight: '500',
  },
  searchInput: {
    backgroundColor: '#fff',
    borderRadius: 10,
    color: '#1f2937',
    flex: 1,
    fontSize: 16,
    height: 40,
    paddingHorizontal: 14,
  },
  spinner: {
    marginLeft: 10,
  },
});

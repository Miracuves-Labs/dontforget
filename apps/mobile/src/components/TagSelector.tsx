import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { TagStore, type Tag } from '../services/TagStore';
import { TagChip } from './TagChip';

const PRESET_COLORS = [
  '#6B7280',
  '#EF4444',
  '#F97316',
  '#EAB308',
  '#22C55E',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
];

interface TagSelectorProps {
  visible: boolean;
  onConfirm: (tags: Tag[]) => void;
  onClose: () => void;
  initialSelected?: string[];
}

export const TagSelector: React.FC<TagSelectorProps> = ({
  visible,
  onConfirm,
  onClose,
  initialSelected = [],
}) => {
  const [tags, setTags] = useState<Tag[]>([]);
  const [selected, setSelected] = useState<Set<string>>(
    new Set(initialSelected),
  );
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PRESET_COLORS[5]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (visible) {
      setSelected(new Set(initialSelected));
      void loadTags();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const loadTags = async () => {
    setLoading(true);
    try {
      const all = await TagStore.getAll();
      setTags(all);
    } finally {
      setLoading(false);
    }
  };

  const toggleTag = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleCreate = async () => {
    if (!newName.trim()) {return;}
    setCreating(true);
    try {
      const tag = await TagStore.create(newName.trim(), newColor);
      setTags((prev) => [...prev, tag]);
      setSelected((prev) => new Set([...prev, tag.id]));
      setNewName('');
    } finally {
      setCreating(false);
    }
  };

  const handleConfirm = () => {
    const selectedTags = tags.filter((t) => selected.has(t.id));
    onConfirm(selectedTags);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>Labels</Text>

          {/* New tag input */}
          <View style={styles.newTagRow}>
            <TextInput
              style={styles.newTagInput}
              value={newName}
              onChangeText={setNewName}
              placeholder="New label name…"
              placeholderTextColor="#9ca3af"
              returnKeyType="done"
              onSubmitEditing={handleCreate}
            />
            <TouchableOpacity
              style={[
                styles.createButton,
                (creating || !newName.trim()) && styles.createButtonDisabled,
              ]}
              onPress={handleCreate}
              disabled={creating || !newName.trim()}
            >
              {creating ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.createButtonText}>Add</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Color picker */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.colorRow}
          >
            {PRESET_COLORS.map((c) => (
              <TouchableOpacity
                key={c}
                style={[
                  styles.colorDot,
                  { backgroundColor: c },
                  newColor === c && styles.colorDotSelected,
                ]}
                onPress={() => setNewColor(c)}
              />
            ))}
          </ScrollView>

          {/* Existing tags */}
          {loading ? (
            <ActivityIndicator style={styles.loader} color="#3b82f6" />
          ) : (
            <ScrollView
              style={styles.tagList}
              keyboardShouldPersistTaps="handled"
            >
              {tags.length === 0 ? (
                <Text style={styles.emptyText}>
                  No labels yet — create one above
                </Text>
              ) : (
                tags.map((tag) => (
                  <TouchableOpacity
                    key={tag.id}
                    style={styles.tagRow}
                    onPress={() => toggleTag(tag.id)}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        selected.has(tag.id) && styles.checkboxChecked,
                      ]}
                    >
                      {selected.has(tag.id) && (
                        <Text style={styles.checkmark}>✓</Text>
                      )}
                    </View>
                    <TagChip tag={tag} />
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          )}

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.doneBtn} onPress={handleConfirm}>
              <Text style={styles.doneBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  cancelBtn: {
    alignItems: 'center',
    borderColor: '#e5e7eb',
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    padding: 12,
  },
  cancelBtnText: {
    color: '#374151',
    fontSize: 15,
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    padding: 24,
  },
  checkbox: {
    alignItems: 'center',
    borderColor: '#d1d5db',
    borderRadius: 6,
    borderWidth: 2,
    height: 22,
    justifyContent: 'center',
    marginRight: 10,
    width: 22,
  },
  checkboxChecked: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  checkmark: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  colorDot: {
    borderRadius: 13,
    height: 26,
    marginRight: 10,
    width: 26,
  },
  colorDotSelected: {
    borderColor: '#111827',
    borderWidth: 3,
  },
  colorRow: {
    marginBottom: 14,
  },
  createButton: {
    alignItems: 'center',
    backgroundColor: '#3b82f6',
    borderRadius: 8,
    minWidth: 56,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  createButtonDisabled: {
    backgroundColor: '#93c5fd',
  },
  createButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  doneBtn: {
    alignItems: 'center',
    backgroundColor: '#3b82f6',
    borderRadius: 10,
    flex: 2,
    padding: 12,
  },
  doneBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  emptyText: {
    color: '#9ca3af',
    fontSize: 14,
    fontStyle: 'italic',
    paddingVertical: 8,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  loader: {
    marginVertical: 20,
  },
  newTagInput: {
    borderColor: '#e5e7eb',
    borderRadius: 8,
    borderWidth: 1,
    color: '#111827',
    flex: 1,
    fontSize: 15,
    padding: 10,
  },
  newTagRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  overlay: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  tagList: {
    marginBottom: 12,
    maxHeight: 220,
  },
  tagRow: {
    alignItems: 'center',
    borderBottomColor: '#f3f4f6',
    borderBottomWidth: 1,
    flexDirection: 'row',
    paddingVertical: 8,
  },
  title: {
    color: '#111827',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
});

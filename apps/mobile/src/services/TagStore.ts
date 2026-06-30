import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@dontforget_tags';

export interface Tag {
  id: string;
  name: string;
  color?: string;
}

function generateId(): string {
  return (
    Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)
  );
}

class TagStoreClass {
  private cache: Tag[] | null = null;

  async getAll(): Promise<Tag[]> {
    if (this.cache !== null) {return this.cache;}
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      this.cache = raw ? (JSON.parse(raw) as Tag[]) : [];
    } catch {
      this.cache = [];
    }
    return this.cache;
  }

  async create(name: string, color?: string): Promise<Tag> {
    const tags = await this.getAll();
    const tag: Tag = { id: generateId(), name: name.trim(), color };
    const updated = [...tags, tag];
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    this.cache = updated;
    return tag;
  }

  async delete(id: string): Promise<void> {
    const tags = await this.getAll();
    const updated = tags.filter((t) => t.id !== id);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    this.cache = updated;
  }

  clearCache(): void {
    this.cache = null;
  }
}

export const TagStore = new TagStoreClass();

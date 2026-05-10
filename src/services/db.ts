import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { SizeSpecId } from '../domain/specs';

export interface TemplateRecord {
  specId: SizeSpecId;
  blob: Blob;
  originalFilename: string;
  uploadedAt: number;
}

interface ThumbgenSchema extends DBSchema {
  templates: {
    key: SizeSpecId;
    value: TemplateRecord;
  };
  presets: {
    key: string;
    value: unknown; // reserved for Phase 3
  };
}

let _db: IDBPDatabase<ThumbgenSchema> | null = null;

export async function openDb(): Promise<IDBPDatabase<ThumbgenSchema>> {
  if (_db) return _db;
  _db = await openDB<ThumbgenSchema>('thumbgen', 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('templates')) {
        db.createObjectStore('templates', { keyPath: 'specId' });
      }
      if (!db.objectStoreNames.contains('presets')) {
        db.createObjectStore('presets');
      }
    },
  });
  return _db;
}

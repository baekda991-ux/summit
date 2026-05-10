import { create } from 'zustand';
import type { TemplateRecord } from '../services/db';
import {
  getAllTemplates,
  uploadTemplate,
  replaceTemplate,
  deleteTemplate,
} from '../services/templates.service';
import type { SizeSpecId } from '../domain/specs';

interface TemplatesState {
  records: Record<string, TemplateRecord>;
  loading: boolean;
  loadTemplates: () => Promise<void>;
  upload: (specId: SizeSpecId, blob: Blob, filename: string) => Promise<void>;
  replace: (specId: SizeSpecId, blob: Blob, filename: string) => Promise<void>;
  remove: (specId: SizeSpecId) => Promise<void>;
}

function indexBySpecId(all: TemplateRecord[]): Record<string, TemplateRecord> {
  const records: Record<string, TemplateRecord> = {};
  for (const r of all) records[r.specId] = r;
  return records;
}

export const useTemplatesStore = create<TemplatesState>()((set) => ({
  records: {},
  loading: false,

  loadTemplates: async () => {
    set({ loading: true });
    const all = await getAllTemplates();
    set({ records: indexBySpecId(all), loading: false });
  },

  upload: async (specId, blob, filename) => {
    await uploadTemplate(specId, blob, filename);
    const all = await getAllTemplates();
    set({ records: indexBySpecId(all) });
  },

  replace: async (specId, blob, filename) => {
    await replaceTemplate(specId, blob, filename);
    const all = await getAllTemplates();
    set({ records: indexBySpecId(all) });
  },

  remove: async (specId) => {
    await deleteTemplate(specId);
    const all = await getAllTemplates();
    set({ records: indexBySpecId(all) });
  },
}));

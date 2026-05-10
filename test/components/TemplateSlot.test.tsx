import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { TemplateSlot } from '../../src/components/TemplateSlot';
import { openDb, type TemplateRecord } from '../../src/services/db';
import { SIZE_SPECS } from '../../src/domain/specs';
import { useTemplatesStore } from '../../src/stores/templates.store';

const spec1000NoLogo = SIZE_SPECS.find((s) => s.id === '1000x1000-no-logo')!;
const spec700 = SIZE_SPECS.find((s) => s.id === '700x700-no-logo')!;

async function makePngBlob(width: number, height: number): Promise<Blob> {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ff0000';
  ctx.fillRect(0, 0, width, height);
  return canvas.convertToBlob({ type: 'image/png' });
}

beforeEach(async () => {
  const db = await openDb();
  await db.clear('templates');
  useTemplatesStore.setState({ records: {}, loading: false });
});

afterEach(() => {
  cleanup();
});

describe('TemplateSlot — empty state', () => {
  it('shows upload prompt text when no record', () => {
    render(<TemplateSlot spec={spec1000NoLogo} record={undefined} />);
    expect(screen.getByText(/PNG \/ JPG/)).toBeTruthy();
  });
});

describe('TemplateSlot — upload via file input', () => {
  it('accepts a correctly-sized file and shows no error', async () => {
    render(<TemplateSlot spec={spec700} record={undefined} />);
    const blob = await makePngBlob(700, 700);
    const file = new File([blob], 'test-bg.png', { type: 'image/png' });
    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => {
      expect(screen.queryByText(/예상/)).toBeNull();
    });
    // Store should now contain the record
    await waitFor(() => {
      const records = useTemplatesStore.getState().records;
      expect(records[spec700.id]).toBeTruthy();
    });
  });

  it('shows Korean dimension error for wrong-sized file', async () => {
    render(<TemplateSlot spec={spec700} record={undefined} />);
    const blob = await makePngBlob(800, 600);
    const file = new File([blob], 'wrong.png', { type: 'image/png' });
    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => {
      expect(screen.getByText(/예상 700×700, 실제 800×600/)).toBeTruthy();
    });
  });
});

describe('TemplateSlot — populated state', () => {
  it('shows Replace and Delete buttons when record is present', async () => {
    const blob = await makePngBlob(700, 700);
    const record: TemplateRecord = {
      specId: spec700.id as '700x700-no-logo',
      blob,
      originalFilename: 'existing.png',
      uploadedAt: Date.now(),
    };
    render(<TemplateSlot spec={spec700} record={record} />);
    expect(screen.getByText('교체')).toBeTruthy();
    expect(screen.getByText('삭제')).toBeTruthy();
  });

  it('clicking Delete calls store.remove with the correct specId', async () => {
    const blob = await makePngBlob(700, 700);
    // Seed store with the record so remove() actually has something to delete
    const db = await openDb();
    const record: TemplateRecord = {
      specId: spec700.id as '700x700-no-logo',
      blob,
      originalFilename: 'existing.png',
      uploadedAt: Date.now(),
    };
    await db.put('templates', record);
    useTemplatesStore.setState({ records: { [spec700.id]: record } });

    render(<TemplateSlot spec={spec700} record={record} />);
    fireEvent.click(screen.getByText('삭제'));
    await waitFor(() => {
      const records = useTemplatesStore.getState().records;
      expect(records[spec700.id]).toBeUndefined();
    });
  });
});

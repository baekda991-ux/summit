import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTemplatesStore } from '../stores/templates.store';
import { TemplateGrid } from '../components/TemplateGrid';
import { TemplateSlot } from '../components/TemplateSlot';

export function TemplatesPage() {
  const { records, loading, loadTemplates } = useTemplatesStore();

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <header className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">바탕이미지 관리</h1>
          <p className="mt-1 text-sm text-gray-500">
            10개 규격의 바탕이미지를 등록하세요.
          </p>
        </div>
        <Link
          to="/generate"
          className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          썸네일 생성하러 가기 →
        </Link>
      </header>
      {loading ? (
        <p className="text-sm text-gray-400">불러오는 중...</p>
      ) : (
        <TemplateGrid
          records={records}
          renderSlot={(spec, record) => (
            <TemplateSlot spec={spec} record={record} />
          )}
        />
      )}
    </div>
  );
}

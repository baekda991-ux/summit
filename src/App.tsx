import { Routes, Route, Navigate } from 'react-router-dom';
import { TemplatesPage } from './pages/TemplatesPage';
import { GeneratePage } from './pages/GeneratePage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/generate" replace />} />
      <Route path="/generate" element={<GeneratePage />} />
      <Route path="/templates" element={<TemplatesPage />} />
    </Routes>
  );
}

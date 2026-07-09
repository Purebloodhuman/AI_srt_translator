import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AppProvider } from './context/AppContext';
import HomePage from './pages/HomePage';
import TranslatePage from './pages/TranslatePage';
import EditorPage from './pages/EditorPage';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#0f0f1a',
              color: '#f1f5f9',
              border: '1px solid #2a2a45',
              borderRadius: '12px',
              fontSize: '14px',
            },
            success: { iconTheme: { primary: '#10b981', secondary: '#0f0f1a' } },
            error: { iconTheme: { primary: '#f43f5e', secondary: '#0f0f1a' } },
          }}
        />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/translating" element={<TranslatePage />} />
          <Route path="/editor" element={<EditorPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}

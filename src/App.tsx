import { Suspense, lazy } from 'react';
import { useWeddingConfig } from './hooks/useWeddingConfig';
import { InvitationPage } from './pages/InvitationPage';

const AdminStudio = lazy(() => import('./pages/AdminStudio'));

function isAdminPath(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.replace(/\/+$/, '');
  return path === '/admin';
}

export function App() {
  const config = useWeddingConfig();

  if (isAdminPath()) {
    return (
      <Suspense
        fallback={
          <div
            role="status"
            aria-live="polite"
            className="min-h-screen bg-studio-bg flex items-center justify-center font-serif-card text-title text-plum"
          >
            Memuatkan Studio Eksport Admin...
          </div>
        }
      >
        <AdminStudio config={config} />
      </Suspense>
    );
  }

  return <InvitationPage config={config} />;
}

export default App;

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
  const { config } = useWeddingConfig();

  if (isAdminPath()) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#EAE7E2] flex items-center justify-center font-serif-card text-[18px] text-[#6D1D46]">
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

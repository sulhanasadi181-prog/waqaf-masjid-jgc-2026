import { useEffect, useState, useCallback } from 'react';
import type { PublicOverviewResponse } from './types/app.ts';
import { PublicPage } from './pages/PublicPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';

function getRoute(): 'public' | 'admin' {
  return window.location.pathname.startsWith('/admin') ? 'admin' : 'public';
}

export default function App() {
  const [route, setRoute] = useState<'public' | 'admin'>(getRoute);
  const [data, setData] = useState<PublicOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPublicOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/public/overview');
      if (!res.ok) {
        throw new Error('Tidak dapat terhubung ke data transparansi saat ini.');
      }
      const json: PublicOverviewResponse = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data publik.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPublicOverview();
  }, [loadPublicOverview]);

  useEffect(() => {
    const onPop = () => setRoute(getRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((target: 'public' | 'admin') => {
    const path = target === 'admin' ? '/admin' : '/';
    window.history.pushState({}, '', path);
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  if (route === 'admin') {
    return (
      <AdminPage
        packages={data?.packages ?? []}
        onNavigatePublic={() => navigate('public')}
        onPublicDataChanged={loadPublicOverview}
      />
    );
  }

  return (
    <PublicPage
      data={data}
      loading={loading}
      error={error}
      onRetry={loadPublicOverview}
      onNavigateAdmin={() => navigate('admin')}
    />
  );
}

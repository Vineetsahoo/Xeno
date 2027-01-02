import '@fontsource-variable/funnel-display';
import '@fontsource-variable/funnel-sans';
import './styles/base.css';
import { lazy, StrictMode, Suspense, useEffect, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { SessionProvider, useSession } from './lib/session.tsx';
import { Loading, Problem, ToastProvider } from './ui/index.tsx';

const Landing = lazy(() => import('./landing/Landing.tsx'));
const AuthPage = lazy(() => import('./auth/AuthPage.tsx'));
const AppRoutes = lazy(() => import('./app/AppRoutes.tsx'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => void window.scrollTo(0, 0), [pathname]);
  return null;
}

function Private({ children }: { children: ReactNode }) {
  const { me, failed, refresh } = useSession();
  const { pathname } = useLocation();
  if (me === undefined) return failed ? <Problem text="Can't reach the server." retry={() => void refresh().catch(() => {})} /> : <Loading />;
  return me ? children : <Navigate to="/signin" replace state={{ from: pathname }} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <ToastProvider>
          <ScrollToTop />
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/signin" element={<AuthPage mode="signin" />} />
              <Route path="/signup" element={<AuthPage mode="signup" />} />
              <Route path="/forgot" element={<AuthPage mode="forgot" />} />
              <Route path="/reset" element={<AuthPage mode="reset" />} />
              <Route path="/app/*" element={<Private><AppRoutes /></Private>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ToastProvider>
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>,
);

import { Suspense, lazy, useLayoutEffect, useMemo } from 'react';
import {
  Navigate,
  Outlet,
  RouterProvider,
  createBrowserRouter,
  useLocation,
  useNavigationType
} from 'react-router-dom';
import { Logo } from './components/Logo.jsx';
import { useAuth } from './context/AuthContext.jsx';
import Landing from './pages/Landing.jsx';

const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Builder = lazy(() => import('./pages/Builder.jsx'));
const Docs = lazy(() => import('./pages/Docs.jsx'));

function FullPageLoader() {
  return (
    <div className="full-loader">
      <Logo />
      <span className="spinner" />
    </div>
  );
}

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!user) return <Navigate to="/?auth_error=login_required" replace viewTransition />;
  return children;
}

function RouteTransition() {
  const location = useLocation();
  const navigationType = useNavigationType();

  useLayoutEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [location.pathname, location.hash]);

  return (
    <div
      key={location.pathname}
      className={`page-transition${navigationType === 'POP' ? ' page-transition-pop' : ''}`}
    >
      <Suspense fallback={<FullPageLoader />}>
        <Outlet />
      </Suspense>
    </div>
  );
}

const router = createBrowserRouter([
  {
    element: <RouteTransition />,
    children: [
      { path: '/', element: <Landing /> },
      { path: '/docs', element: <Docs /> },
      { path: '/app', element: <RequireAuth><Dashboard /></RequireAuth> },
      { path: '/app/bots/:id', element: <RequireAuth><Builder /></RequireAuth> },
      { path: '*', element: <Navigate to="/" replace viewTransition /> }
    ]
  }
]);

export default function App() {
  const routes = useMemo(() => router, []);
  return <RouterProvider router={routes} />;
}

import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import RequireLogin from './components/RequireLogin';
import Login from './pages/Login';
import NotFound from './pages/NotFound';
import Portal from './pages/Portal';

// Loaded after login, so the public pages stay small
const Junction = lazy(() => import('./pages/Junction'));
const Signals = lazy(() => import('./pages/Signals'));
const Analytics = lazy(() => import('./pages/Analytics'));
const System = lazy(() => import('./pages/System'));

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Portal />} />
      <Route path="/login" element={<Login key="login" />} />
      <Route path="/register" element={<Login key="register" registering />} />

      <Route element={<RequireLogin><Layout /></RequireLogin>}>
        <Route path="/dashboard" element={<Junction />} />
        <Route path="/traffic" element={<Navigate to="/dashboard" replace />} />
        <Route path="/signals" element={<Signals />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/status" element={<System />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

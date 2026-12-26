import { Navigate, useLocation } from 'react-router-dom';
import { getToken } from '../services/session';

export default function RequireLogin({ children }) {
  const location = useLocation();
  if (!getToken()) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

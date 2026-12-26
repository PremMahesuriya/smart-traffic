import { Suspense } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { clearSession, getUser } from '../services/session';
import Loading from './Loading';

const PAGES = [
  ['/dashboard', 'Junction'],
  ['/signals', 'Signals'],
  ['/analytics', 'Analytics'],
  ['/status', 'System'],
];

export default function Layout() {
  const navigate = useNavigate();

  const logOut = () => {
    clearSession();
    navigate('/');
  };

  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">Smart Traffic</Link>
        <nav aria-label="Main">
          {PAGES.map(([path, name]) => (
            <NavLink key={path} to={path}>{name}</NavLink>
          ))}
        </nav>
        <div className="account">
          <span>{getUser()?.name}</span>
          <button type="button" onClick={logOut}>Log out</button>
        </div>
      </header>
      <main className="page">
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="footer">
        &copy; {new Date().getFullYear()} Smart Traffic Management System @premmahesuriya
      </footer>
    </div>
  );
}

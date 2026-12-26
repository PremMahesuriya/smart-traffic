import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { STARTING } from '../components/Loading';
import useSlow from '../hooks/useSlow';
import apiService from '../services/api';
import { describeError } from '../utils/errors';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const slow = useSlow(submitting);
  const navigate = useNavigate();
  const location = useLocation();

  // Wakes a sleeping server while the operator is still typing
  useEffect(() => {
    apiService.healthCheck().catch(() => {});
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiService.login(email, password);
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      setError(describeError(err));
      setSubmitting(false);
    }
  };

  return (
    <main className="login">
      <Link to="/" className="brand">Smart Traffic</Link>
      <form onSubmit={submit}>
        <h1>Log in</h1>
        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        <label htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="button" disabled={submitting}>{submitting ? 'Logging in…' : 'Log in'}</button>
        {slow && <p className="form-note" role="status">{STARTING}</p>}
      </form>
      <p className="hint">Accounts are created on the server with “npm run create-user”.</p>
    </main>
  );
}

import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { STARTING } from '../components/Loading';
import useSlow from '../hooks/useSlow';
import apiService from '../services/api';
import { describeError } from '../utils/errors';

// Also the registration page, which only asks for a name in addition
export default function Login({ registering = false }) {
  const [name, setName] = useState('');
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
      if (registering) await apiService.register(name, email, password);
      else await apiService.login(email, password);
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      setError(describeError(err));
      setSubmitting(false);
    }
  };

  const action = registering ? 'Create account' : 'Log in';
  const busy = registering ? 'Creating account…' : 'Logging in…';

  return (
    <main className="login">
      <Link to="/" className="brand">Smart Traffic</Link>
      <form onSubmit={submit}>
        <h1>{action}</h1>
        {registering && (
          <>
            <label htmlFor="name">Name</label>
            <input id="name" autoComplete="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
          </>
        )}
        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus={!registering} />
        <label htmlFor="password">Password{registering && <span className="hint"> (at least 8 characters)</span>}</label>
        <input id="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} minLength={registering ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="button" disabled={submitting}>{submitting ? busy : action}</button>
        {slow && <p className="form-note" role="status">{STARTING}</p>}
      </form>
      <p className="switch">
        {registering ? 'Already have an account? ' : 'New here? '}
        <Link to={registering ? '/login' : '/register'} state={location.state}>
          {registering ? 'Log in' : 'Create an operator account'}
        </Link>
      </p>
    </main>
  );
}

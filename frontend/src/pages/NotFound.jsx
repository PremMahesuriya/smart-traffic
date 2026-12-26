import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="login">
      <h1>Page not found</h1>
      <p>There is nothing at this address.</p>
      <Link to="/" className="button">Go to the start page</Link>
    </main>
  );
}

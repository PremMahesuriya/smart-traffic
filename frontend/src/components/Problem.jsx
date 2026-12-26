import { describeError } from '../utils/errors';

export default function Problem({ error, onRetry, hasData }) {
  if (!error) return null;
  return (
    <div className="problem" role="alert">
      <p>
        {describeError(error)}
        {hasData && ' The page shows the last data it received.'}
      </p>
      <button type="button" onClick={onRetry}>Try again</button>
    </div>
  );
}

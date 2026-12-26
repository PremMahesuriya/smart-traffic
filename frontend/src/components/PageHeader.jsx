import { formatAge, isLive, sourceNote } from '../utils/traffic';

// Page title with the freshness of the data shown below it
export default function PageHeader({ title, reading }) {
  const note = reading && sourceNote(reading.runId);
  return (
    <div className="page-header">
      <h1>{title}</h1>
      {reading && (
        <p className="freshness">
          {note && <span className="tag">{note}</span>}
          {reading.ageSeconds === null && 'No data received yet'}
          {reading.ageSeconds !== null &&
            (isLive(reading) ? 'Live' : `Not live. Last reading ${formatAge(reading.ageSeconds)} ago`)}
        </p>
      )}
    </div>
  );
}

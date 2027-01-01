import { Link } from 'react-router-dom';
import { STARTING } from '../components/Loading';
import RoadView from '../components/RoadView';
import usePolling from '../hooks/usePolling';
import useSlow from '../hooks/useSlow';
import apiService from '../services/api';

const EXAMPLE = [
  { lane: 'A', count: 4, state: 'RED' },
  { lane: 'B', count: 9, state: 'GREEN' },
  { lane: 'C', count: 2, state: 'RED' },
  { lane: 'D', count: 6, state: 'RED' },
];

const STEPS = [
  ['See', 'A camera or video is read frame by frame. YOLOv8 finds cars, motorcycles, buses and trucks, and ByteTrack follows each one.'],
  ['Count', 'Every vehicle is matched to one of four lanes, and each lane is rated from low to very high density.'],
  ['Decide', 'The busiest lane gets green first. No lane with waiting vehicles stays red for more than two minutes.'],
  ['Report', 'Counts and signal phases are stored in MongoDB and appear on the dashboard within seconds.'],
];

function statusText({ data, error }, slow) {
  if (error) return ['bad', 'Backend is not answering'];
  if (!data) return ['', slow ? STARTING : 'Checking the backend…'];
  return data.status === 'ok' ? ['ok', 'Backend and database are running'] : ['bad', 'Database is not connected'];
}

export default function Portal() {
  const health = usePolling(apiService.healthCheck, 5000);
  const slow = useSlow(!health.data && !health.error);
  const [tone, text] = statusText(health, slow);

  return (
    <div className="portal">
      <main>
        <div className="hero">
          <div className="hero-text">
            <h1>Smart Traffic Management</h1>
            <p>Counts the vehicles waiting in each lane from video and gives green to the lane that needs it most.</p>
            <div className="hero-actions">
              <Link to="/dashboard" className="button">Open dashboard</Link>
              <a href="https://github.com/PremMahesuriya/smart-traffic#readme">Documentation</a>
            </div>
            <p className="hint hero-note">Without a connected camera, the dashboard may show simulated traffic. It is always labelled.</p>
            <p className={`status ${tone}`} role="status">{text}</p>
          </div>
          <div className="hero-road">
            <RoadView lanes={EXAMPLE} label="Drawing of a four-lane road with queued vehicles. Lane B has a green signal." />
          </div>
        </div>

        <section className="how">
          <h2>How it works</h2>
          <dl>
            {STEPS.map(([name, description]) => (
              <div key={name}><dt>{name}</dt><dd>{description}</dd></div>
            ))}
          </dl>
        </section>
      </main>
      <footer className="footer">
        &copy; {new Date().getFullYear()} Smart Traffic Management System @premmahesuriya
      </footer>
    </div>
  );
}

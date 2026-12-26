import { signalName } from '../utils/traffic';

export default function SignalState({ state }) {
  return (
    <span className="signal-state">
      <span className={`lamp ${state.toLowerCase()}`} aria-hidden="true" />
      {signalName(state)}
    </span>
  );
}

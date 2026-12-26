import { LANES } from '../utils/traffic';

// A drawing of the road: signal heads over four lanes and the vehicles queued behind the stop line
const LANE_WIDTH = 150;
const EDGE = 20;
const WIDTH = LANE_WIDTH * 4 + EDGE * 2;
const ROAD_TOP = 122;
const ROWS = 5;
const COLUMNS = 2;
const CAR = { width: 34, height: 52, gapX: 16, gapY: 9 };
const FIRST_ROW = ROAD_TOP + 30;
const HEIGHT = FIRST_ROW + ROWS * (CAR.height + CAR.gapY) + 84;
const PAINT = ['#f4f5f5', '#c3c8cb', '#8d979d', '#f4f5f5', '#5f7484', '#d9dcdd', '#a9988a'];
const LAMPS = [
  ['RED', '#dc3c3d'],
  ['YELLOW', '#fbb315'],
  ['GREEN', '#0aac23'],
];

function Vehicle({ x, y, paint }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="2" y="3" width={CAR.width} height={CAR.height} rx="8" fill="#000" opacity="0.28" />
      <rect width={CAR.width} height={CAR.height} rx="8" fill={paint} />
      <path d="M5 17 Q17 11 29 17 L27 24 H7 Z" fill="#22303a" />
      <path d="M7 42 H27 L28 46 Q17 49 6 46 Z" fill="#22303a" />
    </g>
  );
}

function SignalHead({ x, state }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="-3" y="10" width="6" height="14" fill="#4b5257" />
      <rect x="-17" y="20" width="34" height="84" rx="7" fill="#22262a" />
      {LAMPS.map(([name, color], index) => (
        <g key={name}>
          {state === name && <circle cy={35 + index * 27} r="15" cx="0" fill={color} opacity="0.3" />}
          <circle cy={35 + index * 27} r="10.5" cx="0" fill={state === name ? color : '#3b4146'} />
        </g>
      ))}
    </g>
  );
}

// lanes: [{ lane, count, state }]
export default function RoadView({ lanes, label }) {
  const byLane = Object.fromEntries(lanes.map((item) => [item.lane, item]));
  const description =
    label ??
    lanes.map(({ lane, count, state }) => `Lane ${lane}: ${count} vehicles, signal ${state.toLowerCase()}`).join('. ');

  return (
    <svg className="road" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={description}>
      <rect y={ROAD_TOP} width={WIDTH} height={HEIGHT - ROAD_TOP} fill="#3d4347" />
      <rect x={EDGE - 8} y={ROAD_TOP} width="4" height={HEIGHT - ROAD_TOP} fill="#e9ebeb" />
      <rect x={WIDTH - EDGE + 4} y={ROAD_TOP} width="4" height={HEIGHT - ROAD_TOP} fill="#e9ebeb" />
      {[1, 2, 3].map((n) => (
        <line
          key={n}
          x1={EDGE + n * LANE_WIDTH}
          x2={EDGE + n * LANE_WIDTH}
          y1={ROAD_TOP + 20}
          y2={HEIGHT}
          stroke="#e9ebeb"
          strokeWidth="4"
          strokeDasharray="26 20"
        />
      ))}
      <rect x={EDGE - 4} y={ROAD_TOP + 8} width={LANE_WIDTH * 4 + 8} height="9" fill="#e9ebeb" />

      <rect x="0" y="6" width={WIDTH} height="8" fill="#4b5257" />

      {LANES.map((lane, index) => {
        const { count = 0, state = 'RED' } = byLane[lane] ?? {};
        const center = EDGE + (index + 0.5) * LANE_WIDTH;
        const drawn = Math.min(count, ROWS * COLUMNS);
        const left = center - CAR.width - CAR.gapX / 2;
        return (
          <g key={lane}>
            <SignalHead x={center} state={state} />
            {Array.from({ length: drawn }, (_, n) => (
              <Vehicle
                key={n}
                x={left + (n % COLUMNS) * (CAR.width + CAR.gapX)}
                y={FIRST_ROW + Math.floor(n / COLUMNS) * (CAR.height + CAR.gapY)}
                paint={PAINT[(n * 3 + index * 2) % PAINT.length]}
              />
            ))}
            {count > drawn && (
              <text className="road-more" x={center} y={HEIGHT - 66} textAnchor="middle">
                {count - drawn} more
              </text>
            )}
            <text className="road-letter" x={center} y={HEIGHT - 14} textAnchor="middle">
              {lane}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

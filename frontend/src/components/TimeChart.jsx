import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatClock } from '../utils/traffic';

const TICK = { fill: '#5c6469', fontSize: 13 };

function ChartTooltip({ active, payload, label, name }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="tooltip">
      <strong>{payload[0].value}</strong> vehicles
      <div>{name} at {formatClock(label)}</div>
    </div>
  );
}

// Even whole-number steps from 0 to just above the highest value
const axisTicks = (highest) => {
  const step = Math.max(1, Math.ceil(highest / 4));
  return [0, 1, 2, 3, 4].map((n) => n * step);
};

// One line of vehicle counts over the video's timeline. `max` gives several charts the same scale.
export default function TimeChart({ data, dataKey, name, height = 200, max, syncId }) {
  const ticks = axisTicks(max ?? Math.max(...data.map((row) => row[dataKey])));
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <ComposedChart data={data} syncId={syncId} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#e3e6e7" />
          <XAxis
            dataKey="time"
            type="number"
            domain={['dataMin', 'dataMax']}
            tickFormatter={formatClock}
            tick={TICK}
            tickLine={false}
            axisLine={{ stroke: '#b9bfc2' }}
            minTickGap={40}
          />
          <YAxis
            domain={[0, ticks[ticks.length - 1]]}
            ticks={ticks}
            interval={0}
            tick={TICK}
            tickLine={false}
            axisLine={false}
            width={32}
          />
          <Tooltip content={<ChartTooltip name={name} />} cursor={{ stroke: '#8b9498' }} />
          <Area dataKey={dataKey} type="linear" stroke="none" fill="#257de0" fillOpacity={0.1} isAnimationActive={false} activeDot={false} tooltipType="none" />
          <Line
            dataKey={dataKey}
            type="linear"
            stroke="#257de0"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

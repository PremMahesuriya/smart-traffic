// Horizontal bars with the value at the end. items: [{ name, value, label }]
export default function BarList({ items }) {
  const max = Math.max(...items.map(({ value }) => value), 0);
  return (
    <ul className="bars">
      {items.map(({ name, value, label }) => (
        <li key={name}>
          <span>{name}</span>
          <span className="bar-track">
            <i style={{ width: `${max > 0 ? (value / max) * 100 : 0}%` }} />
            <b>{label}</b>
          </span>
        </li>
      ))}
    </ul>
  );
}

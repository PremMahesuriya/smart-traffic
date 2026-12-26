import { DENSITIES, densityName } from '../utils/traffic';

export default function DensityLevel({ density }) {
  const level = DENSITIES.indexOf(density) + 1;
  return (
    <span className="density">
      <span className="density-steps" aria-hidden="true">
        {DENSITIES.map((name, index) => (
          <i key={name} className={index < level ? 'on' : undefined} />
        ))}
      </span>
      {densityName(density)}
    </span>
  );
}

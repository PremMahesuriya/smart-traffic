// Same limits as DENSITY_THRESHOLDS in ai/signal_control/config.py
export const classifyDensity = (count) => {
  if (count <= 5) return 'Low';
  if (count <= 10) return 'Medium';
  if (count <= 20) return 'High';
  return 'Very High';
};

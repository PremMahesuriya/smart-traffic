import fs from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { connectDB } from '../config/database.js';
import TrafficLog from '../models/TrafficLog.js';
import SignalLog from '../models/SignalLog.js';
import { classifyDensity } from '../utils/density.js';

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));
const outputDir = join(__dirname, '../../output');

// Simple CSV parser helper
const parseCSV = (filePath) => {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n').map((line) => line.trim()).filter((line) => line.length > 0);
  if (lines.length === 0) return [];

  const headers = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const values = line.split(',').map((v) => v.trim());
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = values[i] || '';
    });
    return obj;
  });
};

const YELLOW_SEC = 3;

// The CSV has one row per lane for every moment. Only one lane can be active, so each
// group of rows becomes one signal record. The remaining time is not in the CSV and is
// worked out from when the current phase began.
const toSignalLogs = (rows, runId) => {
  const moments = new Map();
  rows.forEach((row) => {
    const timestamp = parseFloat(row['Timestamp']);
    if (isNaN(timestamp)) return;
    const state = (row['Signal Status'] || 'RED').toUpperCase();
    const active = moments.get(timestamp);
    if (state !== 'RED') {
      const greenTime = parseInt(row['Assigned Green Time'], 10) || 0;
      moments.set(timestamp, { activeLane: row['Lane'], signalState: state, greenTime });
    } else if (!active) {
      moments.set(timestamp, { activeLane: 'None', signalState: 'RED', greenTime: 0 });
    }
  });

  let phase = null;
  return [...moments].map(([timestamp, signal]) => {
    if (!phase || phase.lane !== signal.activeLane || phase.state !== signal.signalState) {
      phase = { lane: signal.activeLane, state: signal.signalState, start: timestamp };
    }
    const length = { GREEN: signal.greenTime, YELLOW: YELLOW_SEC, RED: 0 }[signal.signalState] ?? 0;
    const remainingTime = Math.max(0, length - (timestamp - phase.start));
    return { runId, timestamp, ...signal, remainingTime };
  });
};

// Replace only the records of an earlier import of the same file
const replaceRun = async (Model, runId, logs) => {
  await Model.deleteMany({ runId });
  await Model.insertMany(logs);
};

export const importCSVData = async () => {
  console.log(`[IMPORTER] Scanning output directory for CSV logs in: ${outputDir}`);

  if (!fs.existsSync(outputDir)) {
    console.warn(`[IMPORTER] Output directory not found. No CSVs to import.`);
    return;
  }

  const files = fs.readdirSync(outputDir);
  const laneCountsFiles = files.filter((f) => f.endsWith('_lane_counts.csv'));
  const signalLogsFiles = files.filter((f) => f.endsWith('_signal_logs.csv'));

  console.log(`[IMPORTER] Found ${laneCountsFiles.length} lane count CSV files.`);
  console.log(`[IMPORTER] Found ${signalLogsFiles.length} signal log CSV files.`);

  // Import Traffic Logs
  for (const file of laneCountsFiles) {
    const filePath = join(outputDir, file);
    try {
      console.log(`[IMPORTER] Processing: ${file}`);
      const runId = `csv:${file.replace('_lane_counts.csv', '')}`;
      const rows = parseCSV(filePath);
      const logsToInsert = [];

      rows.forEach((row) => {
        const timestamp = parseFloat(row['Timestamp']);
        if (isNaN(timestamp)) return;

        // Process for each lane A, B, C, D
        ['A', 'B', 'C', 'D'].forEach((lane) => {
          const liveCountKey = `Lane_${lane}_Live`;
          const count = parseInt(row[liveCountKey], 10) || 0;

          logsToInsert.push({
            runId,
            timestamp,
            lane,
            vehicleCount: count,
            density: classifyDensity(count),
            processingTime: 60.0, // Placeholder, because the CSV file does not contain it
          });
        });
      });

      if (logsToInsert.length > 0) {
        await replaceRun(TrafficLog, runId, logsToInsert);
        console.log(`[IMPORTER] Successfully imported ${logsToInsert.length} traffic log records from ${file}`);
      }
    } catch (err) {
      console.error(`[IMPORTER] Error importing ${file}: ${err.message}`);
    }
  }

  // Import Signal Logs
  for (const file of signalLogsFiles) {
    const filePath = join(outputDir, file);
    try {
      console.log(`[IMPORTER] Processing: ${file}`);
      const runId = `csv:${file.replace('_signal_logs.csv', '')}`;
      const logsToInsert = toSignalLogs(parseCSV(filePath), runId);

      if (logsToInsert.length > 0) {
        await replaceRun(SignalLog, runId, logsToInsert);
        console.log(`[IMPORTER] Successfully imported ${logsToInsert.length} signal logs from ${file}`);
      }
    } catch (err) {
      console.error(`[IMPORTER] Error importing ${file}: ${err.message}`);
    }
  }

  console.log('[IMPORTER] Data import completed successfully.');
};

// Run script directly if executed from command line
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/smart_traffic';
  connectDB(uri)
    .then(() => importCSVData())
    .then(() => {
      console.log('[IMPORTER] Script execution finished.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[IMPORTER] Script failed:', err);
      process.exit(1);
    });
}

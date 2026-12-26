import mongoose from 'mongoose';

const signalLogSchema = new mongoose.Schema(
  {
    timestamp: {
      type: Number,
      required: true,
    },
    runId: {
      type: String, // One AI pipeline run; video timestamps restart at 0 in every run
    },
    activeLane: {
      type: String,
      required: true,
      enum: ['A', 'B', 'C', 'D', 'None'],
    },
    signalState: {
      type: String, // 'GREEN', 'YELLOW', 'RED'
      required: true,
      enum: ['GREEN', 'YELLOW', 'RED'],
    },
    greenTime: {
      type: Number,
      required: true,
      min: 0,
    },
    remainingTime: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

signalLogSchema.index({ activeLane: 1, timestamp: -1 });
signalLogSchema.index({ runId: 1, createdAt: -1 });
signalLogSchema.index({ createdAt: -1 });

export default mongoose.model('SignalLog', signalLogSchema);

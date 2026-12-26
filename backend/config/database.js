import mongoose from 'mongoose';

const RETRY_MS = 5000;

// Keeps trying, so the server can start before MongoDB is reachable
export const connectWithRetry = async (uri) => {
  for (;;) {
    try {
      const { connection } = await mongoose.connect(uri);
      console.log(`MongoDB Connected: ${connection.host}`);
      return;
    } catch (error) {
      console.error(`Database connection error: ${error.message}. Trying again in ${RETRY_MS / 1000} s.`);
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
  }
};

export const connectDB = async (uri) => {
  try {
    const conn = await mongoose.connect(uri);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`Database connection error: ${error.message}`);
    process.exit(1);
  }
};

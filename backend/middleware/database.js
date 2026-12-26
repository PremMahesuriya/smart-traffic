import mongoose from 'mongoose';

export const isDatabaseConnected = () => mongoose.connection.readyState === mongoose.ConnectionStates.connected;

// Answer at once when MongoDB is down, instead of leaving the request hanging
export const requireDatabase = (req, res, next) => {
  if (!isDatabaseConnected()) {
    return res.status(503).json({ error: 'The database is not available' });
  }
  next();
};

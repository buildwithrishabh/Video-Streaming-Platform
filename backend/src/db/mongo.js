import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../shared/logger/logger.js';

export async function connectMongo() {
  mongoose.connection.on('error', (err) => {
    logger.error({ err }, 'MongoDB connection error');
  });

  await mongoose.connect(env.MONGO_URI);
  logger.info('MongoDB connected');
}

export async function disconnectMongo() {
  await mongoose.disconnect();
  logger.info('MongoDB disconnected');
}

export function isMongoReady() {
  return mongoose.connection.readyState === 1;
}
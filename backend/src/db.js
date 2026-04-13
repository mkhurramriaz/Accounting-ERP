'use strict';

const mongoose = require('mongoose');

const MAX_RETRIES = 5;
const RETRY_INTERVAL_MS = 5000;

let retryCount = 0;

/**
 * Builds the Mongoose connection options.
 */
function getConnectionOptions() {
  return {
    serverSelectionTimeoutMS: 10000, // Timeout after 10s of not finding a server
    socketTimeoutMS: 45000, // Close sockets after 45s of inactivity
    maxPoolSize: 10, // Maintain up to 10 socket connections
    minPoolSize: 2, // Maintain at least 2 socket connections
  };
}

/**
 * Connects to MongoDB with retry logic.
 * @param {string} uri - The MongoDB connection string.
 */
async function connectDB(uri) {
  if (!uri) {
    console.error('🚫 [DB] DATABASE environment variable is not set. Cannot connect.');
    process.exit(1);
  }

  try {
    await mongoose.connect(uri, getConnectionOptions());
    retryCount = 0;
  } catch (error) {
    retryCount++;
    console.error(`🔥 [DB] Connection attempt ${retryCount} failed: ${error.message}`);

    if (retryCount >= MAX_RETRIES) {
      console.error(`🚫 [DB] Maximum retries (${MAX_RETRIES}) reached. Shutting down.`);
      process.exit(1);
    }

    console.log(`⏳ [DB] Retrying in ${RETRY_INTERVAL_MS / 1000}s...`);
    setTimeout(() => connectDB(uri), RETRY_INTERVAL_MS);
  }
}

/**
 * Attaches event listeners for ongoing connection monitoring.
 */
function attachConnectionEvents() {
  const db = mongoose.connection;

  db.on('connected', () => {
    console.log(`✅ [DB] MongoDB connected → ${sanitizeUri(process.env.DATABASE)}`);
  });

  db.on('disconnected', () => {
    console.warn('⚠️  [DB] MongoDB disconnected. Attempting to reconnect...');
  });

  db.on('reconnected', () => {
    console.log('✅ [DB] MongoDB reconnected successfully.');
  });

  db.on('error', (error) => {
    console.error(`🔥 [DB] MongoDB error: ${error.message}`);
    // Trigger graceful reconnect
    mongoose.disconnect();
  });

  db.on('close', () => {
    console.warn('⚠️  [DB] MongoDB connection closed.');
  });
}

/**
 * Gracefully closes the database connection.
 * Used during process termination.
 */
async function disconnectDB() {
  try {
    await mongoose.connection.close();
    console.log('👋 [DB] MongoDB connection closed gracefully.');
  } catch (error) {
    console.error(`🚫 [DB] Error closing MongoDB connection: ${error.message}`);
  }
}

/**
 * Returns the current connection state as a human-readable string.
 */
function getConnectionState() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] || 'unknown';
}

/**
 * Sanitizes a connection URI for safe logging by masking credentials.
 * @param {string} uri
 */
function sanitizeUri(uri = '') {
  try {
    const url = new URL(uri);
    if (url.password) url.password = '****';
    if (url.username) url.username = url.username.substring(0, 3) + '***';
    return url.toString();
  } catch {
    return uri.replace(/:\/\/.+@/, '://****@'); // Fallback regex mask
  }
}

module.exports = {
  connectDB,
  attachConnectionEvents,
  disconnectDB,
  getConnectionState,
};

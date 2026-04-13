'use strict';

require('module-alias/register');

// ─── Node version guard ───────────────────────────────────────────────────────
const [major] = process.versions.node.split('.').map(parseFloat);
if (major < 20) {
  console.error('🚫 Please upgrade Node.js to version 20 or greater.');
  process.exit(1);
}

// ─── Environment ──────────────────────────────────────────────────────────────
require('dotenv').config({ path: '.env' });
require('dotenv').config({ path: '.env.local' }); // Local overrides (gitignored)

// ─── Validate required variables ─────────────────────────────────────────────
const REQUIRED_ENV = ['DATABASE', 'JWT_SECRET'];
const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`🚫 Missing required environment variables: ${missing.join(', ')}`);
  console.error('   Please copy backend/.env.example to backend/.env and fill in the values.');
  process.exit(1);
}

// ─── Database ─────────────────────────────────────────────────────────────────
const { connectDB, attachConnectionEvents, disconnectDB } = require('./db');
const { globSync } = require('glob');
const path = require('path');

// Attach Mongoose lifecycle event listeners before connecting
attachConnectionEvents();

// Connect to MongoDB (with retry logic in db.js)
connectDB(process.env.DATABASE);

// Auto-load all Mongoose models so they are registered before any request arrives
const modelsFiles = globSync('./src/models/**/*.js');
for (const filePath of modelsFiles) {
  require(path.resolve(filePath));
}

// ─── App ──────────────────────────────────────────────────────────────────────
const app = require('./app');
const PORT = process.env.PORT || 8888;
app.set('port', PORT);

const server = app.listen(PORT, () => {
  console.log(`🚀 [Server] Express running → PORT ${server.address().port} | ENV: ${process.env.NODE_ENV || 'development'}`);
});

// ─── Graceful Shutdown ────────────────────────────────────────────────────────
async function shutdown(signal) {
  console.log(`\n⚠️  [Server] ${signal} received. Shutting down gracefully...`);

  server.close(async () => {
    console.log('✅ [Server] HTTP server closed.');
    await disconnectDB();
    console.log('👋 [Server] Shutdown complete.');
    process.exit(0);
  });

  // Force shutdown after 15 seconds if graceful shutdown takes too long
  setTimeout(() => {
    console.error('🚫 [Server] Forced shutdown after timeout.');
    process.exit(1);
  }, 15000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  console.error('🔥 [Server] Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('🔥 [Server] Uncaught Exception:', error.message);
  shutdown('uncaughtException');
});

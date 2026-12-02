const express = require('express');

const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');

const coreAuthRouter = require('./routes/coreRoutes/coreAuth');
const coreApiRouter = require('./routes/coreRoutes/coreApi');
const coreDownloadRouter = require('./routes/coreRoutes/coreDownloadRouter');
const corePublicRouter = require('./routes/coreRoutes/corePublicRouter');
const adminAuth = require('./controllers/coreControllers/adminAuth');

const errorHandlers = require('./handlers/errorHandlers');
const erpApiRouter = require('./routes/appRoutes/appApi');
const agentRouter = require('./routes/agentRoutes');
const accessRouter = require('./routes/accessRoutes');
const { requirePasswordChanged } = require('./middlewares/rbac');

// create our Express app
const app = express();

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);

app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(compression());

// ─── Health Check ─────────────────────────────────────────────────────────────
// Used by Docker HEALTHCHECK, load balancers, and uptime monitors.
// Returns 200 when the server and DB are healthy, 503 otherwise.
app.get('/api/health', (req, res) => {
  const { getConnectionState } = require('./db');
  const dbState = getConnectionState();
  const isHealthy = dbState === 'connected';

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
    environment: process.env.NODE_ENV || 'development',
    services: {
      database: {
        state: dbState,
        healthy: isHealthy,
      },
    },
    version: process.env.npm_package_version || '4.1.0',
  });
});

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api', coreAuthRouter);
app.use('/api/agent', agentRouter);
app.use('/api', adminAuth.isValidAuthToken, requirePasswordChanged, accessRouter);
app.use('/api', adminAuth.isValidAuthToken, requirePasswordChanged, coreApiRouter);
app.use('/api', adminAuth.isValidAuthToken, requirePasswordChanged, erpApiRouter);

app.use('/download', coreDownloadRouter);
app.use('/public', corePublicRouter);

// ─── Error Handlers ───────────────────────────────────────────────────────────
// If routes above didn't match, send a 404
app.use(errorHandlers.notFound);

// Production error handler (no stack traces leaked)
app.use(errorHandlers.productionErrors);

module.exports = app;

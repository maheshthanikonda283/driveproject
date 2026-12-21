import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { seedDatabase } from './db/seed';
import { eventBus } from './events/eventBus';
import authRoutes from './routes/authRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import programsRoutes from './routes/programsRoutes';
import productionRoutes from './routes/productionRoutes';
import qualityRoutes from './routes/qualityRoutes';
import supplyChainRoutes from './routes/supplyChainRoutes';
import serviceRoutes from './routes/serviceRoutes';
import collabAdminRoutes from './routes/collabAdminRoutes';
import { queryAll } from './db';
import { triggerRealtimeTelemetryTick } from './services/realtimeEngine';

const PORT = Number(process.env.PORT || 4000);

// Initialize schema & seed demo records if database is empty
seedDatabase(false);

export const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Ensure DB is initialized on cold starts
app.use((_req, _res, next) => {
  seedDatabase(false);
  next();
});

// Health & metadata
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'Nexgile FactoryIQ API',
    environment: process.env.VERCEL ? 'vercel-serverless' : 'local',
    timestamp: new Date().toISOString(),
  });
});

// Master lookup endpoint for dropdowns
app.get('/api/master/lookups', (_req, res) => {
  const sites = queryAll(`SELECT id, code, name, region FROM sites ORDER BY code ASC`);
  const customers = queryAll(`SELECT id, code, name FROM customer_accounts ORDER BY name ASC`);
  const suppliers = queryAll(`SELECT id, code, name FROM suppliers ORDER BY name ASC`);
  const programs = queryAll(`SELECT id, code, name FROM programs ORDER BY code ASC`);
  const projects = queryAll(`SELECT id, code, name FROM projects ORDER BY code ASC`);
  res.json({ sites, customers, suppliers, programs, projects });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/programs', programsRoutes);
app.use('/api/production', productionRoutes);
app.use('/api/quality', qualityRoutes);
app.use('/api/supply-chain', supplyChainRoutes);
app.use('/api/service', serviceRoutes);
app.use('/api', collabAdminRoutes);

// Serve built client in standalone local production if present
if (!process.env.VERCEL) {
  const clientDist = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });
  eventBus.attachWebSocketServer(wss);

  // Autonomous local real-time telemetry stream every 20s
  setInterval(() => {
    try {
      triggerRealtimeTelemetryTick('FactoryIQ Live Edge');
    } catch {
      // ignore
    }
  }, 20000);

  server.listen(PORT, () => {
    console.log(`Nexgile FactoryIQ Server running on http://localhost:${PORT}`);
  });
}

export default app;

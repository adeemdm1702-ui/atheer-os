import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { apiRouter } from './src/server/routes.ts';
import { portalRouter, publicRouter } from './src/server/portalRoutes.ts';
import { admissionsRouter } from './src/server/admissionsRoutes.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env['PORT'] || 3000);

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Health endpoint (does not probe DB at boot)
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', app: 'ATHEER OS', timestamp: new Date().toISOString() });
  });

  // Mount existing staff REST API + new admissions, public, and portal routers
  app.use('/api/public', publicRouter);
  app.use('/api/portal', portalRouter);
  app.use('/api/admissions', admissionsRouter);
  app.use('/api', apiRouter);

  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ATHEER OS running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ATHEER OS server:', err);
  process.exit(1);
});

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createPanchangRouter } from './src/routes/panchangRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  // Multi-site CORS configuration driven by ALLOWED_ORIGINS env var
  const defaultOrigins = [
    'https://shrisanatanam.com',
    'https://www.shrisanatanam.com',
    'https://engine.jyotisham.dgmine.in',
    'http://localhost:3000',
    'http://localhost:5173'
  ];
  const envOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(o => o.trim())
    .filter(Boolean);
  const allowedOrigins = envOrigins.length > 0 ? envOrigins : defaultOrigins;
  const allowAll = allowedOrigins.includes('*');

  app.use(cors({
    origin: (origin, callback) => {
      if (!origin || allowAll || process.env.NODE_ENV !== 'production') {
        return callback(null, true);
      }
      if (allowedOrigins.some(allowed => origin === allowed || origin.endsWith(`.${allowed.replace(/^https?:\/\//, '')}`))) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    methods: ['GET', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  }));

  app.use(express.json());

  // Mount the Vedic Panchang Calculation Engine REST API
  app.use('/panchang', createPanchangRouter());

  // Vite development middleware or static production serving
  const distDir = path.join(__dirname, 'dist');
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        service: 'Jyotisham Drik Panchang Calculation Engine & REST API',
        health: '/panchang/health',
        daily: '/panchang/daily?date=2026-12-30&lat=26.50&lon=78.00&tz=Asia/Kolkata'
      });
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Jyotisham Drik Panchang Engine & REST API listening on port ${PORT}`);
  });
}

startServer();

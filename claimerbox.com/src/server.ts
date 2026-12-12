import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { env } from './config/env.js';
import { initDatabase } from './config/db.js';
import apiRouter from './routes/api.js';

const app = express();
app.use(cors());
app.use(express.json());

// Servir archivos estáticos desde dist/public (producción) o public (desarrollo)
const distPublic = path.resolve(__dirname, 'public');
const devPublic = path.resolve(process.cwd(), 'public');
const staticDir = fs.existsSync(distPublic) ? distPublic : devPublic;

app.use(express.static(staticDir));
app.use('/api', apiRouter);

app.get('*', (_req, res) => {
  res.sendFile(path.join(staticDir, 'index.html'));
});

app.listen(env.port, async () => {
  console.log(`🚀 ClaimerBox DB Studio corriendo en http://localhost:${env.port}`);
  try {
    await initDatabase();
    console.log(`✅ Conectado a MySQL (${env.db.database})`);
  } catch (err) {
    console.warn('⚠️  Servidor iniciado, pero la conexión inicial a MySQL falló:', (err as Error).message);
  }
});

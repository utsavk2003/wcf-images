import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { syncWonderchefInventory, SYNC_STAGES } from './syncWonderchef.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const downloadsDir = path.resolve(rootDir, 'downloads');

if (!fs.existsSync(downloadsDir)) {
  fs.mkdirSync(downloadsDir, { recursive: true });
}

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    hasCredentials: !!(process.env.WONDERCHEF_USERNAME && process.env.WONDERCHEF_PASSWORD),
  });
});

// Get latest downloaded inventory info
app.get('/api/latest-inventory', (req, res) => {
  try {
    if (!fs.existsSync(downloadsDir)) {
      return res.json({ available: false });
    }

    const files = fs
      .readdirSync(downloadsDir)
      .filter(f => f.endsWith('.xls') || f.endsWith('.xlsx'))
      .map(f => {
        const fullPath = path.join(downloadsDir, f);
        const stat = fs.statSync(fullPath);
        return {
          filename: f,
          size: stat.size,
          createdAt: stat.birthtime || stat.mtime,
        };
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    if (files.length === 0) {
      return res.json({ available: false });
    }

    return res.json({
      available: true,
      latest: files[0],
      totalFiles: files.length,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Download an inventory Excel file
app.get('/api/download/:filename', (req, res) => {
  try {
    const filename = path.basename(req.params.filename);
    const filePath = path.join(downloadsDir, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/vnd.ms-excel');
    return res.sendFile(filePath);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Live Sync with Server-Sent Events (SSE)
app.get('/api/sync-inventory/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (data) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  let currentStage = 1;

  try {
    sendEvent({
      type: 'start',
      message: 'Initiating Wonderchef Portal synchronization...',
      stages: SYNC_STAGES,
    });

    const result = await syncWonderchefInventory({
      downloadDir: downloadsDir,
      onProgress: (stageId, message, details) => {
        currentStage = stageId;
        sendEvent({
          type: 'progress',
          stageId,
          message,
          details: {
            ...details,
            // Avoid sending large array over SSE
            records: undefined,
            sample: details?.sample || undefined,
          },
        });
      },
    });

    sendEvent({
      type: 'complete',
      stageId: 7,
      message: 'Inventory sync completed successfully.',
      result: {
        filename: result.filename,
        fileSize: result.fileSize,
        recordCount: result.recordCount,
        timestamp: result.timestamp,
        downloadUrl: `/api/download/${result.filename}`,
        sample: result.sample,
      },
    });

    res.end();
  } catch (err) {
    console.error('Sync error:', err);
    sendEvent({
      type: 'error',
      stageId: currentStage,
      message: err.message || 'An unexpected error occurred during inventory synchronization.',
    });
    res.end();
  }
});

// Serve frontend static build in production
const distDir = path.resolve(rootDir, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(path.join(distDir, 'index.html'));
    }
    next();
  });
}

const server = app.listen(PORT, () => {
  console.log(`[Wonderchef Sync Server] Running on http://localhost:${PORT}`);
});

export default app;

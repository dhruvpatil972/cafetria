import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env';
import { prisma } from './db/prisma';
import { dsaRuntime } from './dsa/dsaRuntime';
import { errorHandler } from './middleware/errorHandler';
import { analyticsRouter } from './routes/analyticsRoutes';
import { authRouter } from './routes/authRoutes';
import { feedbackRouter } from './routes/feedbackRoutes';
import { inventoryRouter } from './routes/inventoryRoutes';
import { menuRouter } from './routes/menuRoutes';
import { orderRouter } from './routes/orderRoutes';
import { staffRouter } from './routes/staffRoutes';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    cors({
      origin: env.corsOrigin,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Basic rate-limiting on authentication & write routes
  const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        status: 'ok',
        brand: env.cafeteriaName,
        queueCount: dsaRuntime.pendingQueue.size(),
        historyCount: dsaRuntime.completedHistory.size(),
      });
    } catch (err) {
      res.status(500).json({ status: 'error', error: String(err) });
    }
  });

  app.get('/api/config/public', async (_req, res, next) => {
    try {
      const settings = await prisma.appSetting.findMany();
      const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));
      res.json({
        brandName: map.brandName ?? env.cafeteriaName,
        tagline: map.tagline ?? env.cafeteriaTagline,
        sampleTaxRate: Number(map.sampleTaxRate ?? env.sampleTaxRate),
        taxDisclaimer:
          map.taxDisclaimer ??
          'Configured tax rate is an explicit sample setting for academic demonstration purposes.',
        queueCapacity: Number(map.queueCapacity ?? env.queueCapacity),
      });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/auth', authLimiter, authRouter);
  app.use('/api/menu', menuRouter);
  app.use('/api/orders', orderRouter);
  app.use('/api/inventory', inventoryRouter);
  app.use('/api/feedback', feedbackRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/staff', staffRouter);

  app.use(errorHandler);
  return app;
}

if (require.main === module) {
  const app = createApp();
  dsaRuntime
    .syncFromDatabase()
    .then(() => {
      app.listen(env.port, () => {
        console.log(
          `${env.cafeteriaName} API running on http://localhost:${env.port} (Queue=${dsaRuntime.pendingQueue.size()}, History=${dsaRuntime.completedHistory.size()})`,
        );
      });
    })
    .catch((err) => {
      console.error('Failed to sync DSA runtime from database on startup:', err);
      process.exit(1);
    });
}

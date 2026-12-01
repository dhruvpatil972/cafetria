import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  jwtSecret:
    process.env.JWT_SECRET ?? 'the-campus-table-local-dev-jwt-secret-key-2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '12h',
  cafeteriaName: process.env.CAFETERIA_NAME ?? 'The Campus Table',
  cafeteriaTagline: process.env.CAFETERIA_TAGLINE ?? 'Good Food. Better Days.',
  sampleTaxRate: Number(process.env.SAMPLE_TAX_RATE ?? 5.0),
  queueCapacity: Number(process.env.QUEUE_CAPACITY ?? 50),
} as const;

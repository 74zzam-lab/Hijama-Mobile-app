import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT || 3780),
  databaseUrl: process.env.DATABASE_URL || 'postgres://tadawi:tadawi@localhost:5432/tadawi_owner',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  jwtAccessTtl: process.env.JWT_ACCESS_TTL || '15m',
  jwtRefreshTtlDays: Number(process.env.JWT_REFRESH_TTL_DAYS || 30),
  publisherApiKey: process.env.PUBLISHER_API_KEY_SEED || 'demo-publisher-key',
  nodeEnv: process.env.NODE_ENV || 'development',
};

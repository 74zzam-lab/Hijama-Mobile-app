import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { config } from './config.js';
import { authRoutes } from './routes/auth.js';
import { dataRoutes } from './routes/data.js';
import { publisherRoutes } from './routes/publisher.js';

const app = Fastify({ logger: true });

await app.register(helmet);
await app.register(cors, { origin: true });
await app.register(rateLimit, { max: 120, timeWindow: '1 minute' });

app.get('/health', async () => ({ ok: true, service: 'tadawi-owner-api' }));

authRoutes(app);
dataRoutes(app);
publisherRoutes(app);

app.setErrorHandler((err, _req, reply) => {
  app.log.error(err);
  reply.status(500).send({
    ok: false,
    code: 'INTERNAL_ERROR',
    message: 'حدث خطأ — حاول مجدداً',
    retryable: true,
  });
});

try {
  await app.listen({ port: config.port, host: '0.0.0.0' });
  console.log(`Tadawi Owner API listening on :${config.port}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

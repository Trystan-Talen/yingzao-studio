import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { CoreServices } from '../../core';
import { AppError } from '../../errors';
import type { EmailVerificationService } from './service';

export async function registerEmailVerificationRoutes(
  app: FastifyInstance,
  service: EmailVerificationService,
  core: CoreServices,
) {
  app.post(
    '/api/v1/auth/email-verification',
    { config: { rateLimit: { max: 10, timeWindow: '1 hour' } } },
    async (req) => {
      const actor = await core.authenticate(req);
      if (!actor || actor.authType !== 'session')
        throw new AppError(401, 'UNAUTHENTICATED', '请先登录');
      return { data: service.start(actor.userId) };
    },
  );
  // The link may be opened in another browser, so confirmation needs only the token.
  app.post(
    '/api/v1/auth/email-verification/confirm',
    {
      schema: { body: z.object({ token: z.string().min(20).max(100) }).strict() },
      config: { rateLimit: { max: 20, timeWindow: '15 minutes' } },
    },
    async (req) => {
      const { token } = z.object({ token: z.string() }).parse(req.body);
      return { data: service.confirm(token) };
    },
  );
}

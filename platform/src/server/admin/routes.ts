import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { CoreServices } from '../core';
import type { DatabaseContext } from '../db/connection';
import { AppError } from '../errors';
import { isInstallationOwner } from '../core/installation-owner';
import type { PlatformAdminService } from './service';

export async function registerPlatformAdminRoutes(
  app: FastifyInstance,
  service: PlatformAdminService,
  core: CoreServices,
  db: DatabaseContext,
) {
  // Browser sessions only: API keys never reach the operator console.
  async function operator(req: FastifyRequest) {
    const actor = await core.authenticate(req);
    if (!actor) throw new AppError(401, 'UNAUTHENTICATED', '请先登录');
    if (actor.authType !== 'session' || !isInstallationOwner(db, actor.userId))
      throw new AppError(403, 'PLATFORM_ADMIN_REQUIRED', '只有平台管理员可以访问后台');
    return actor;
  }
  app.get('/api/v1/admin/overview', async (req) => {
    await operator(req);
    return { data: service.overview() };
  });
  app.get('/api/v1/admin/users', async (req) => {
    await operator(req);
    return { data: service.users(req.query) };
  });
  app.post('/api/v1/admin/users/:id/credits', async (req, reply) => {
    const actor = await operator(req);
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    reply.code(201);
    return {
      data: service.grantCredits(actor.userId, { ...(req.body as object), userId: id }),
    };
  });
  app.put('/api/v1/admin/users/:id/status', async (req) => {
    const actor = await operator(req);
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    return { data: service.setAccountStatus(actor.userId, id, req.body) };
  });
  app.get('/api/v1/admin/jobs', async (req) => {
    await operator(req);
    return { data: service.jobs(req.query) };
  });
  app.post('/api/v1/admin/jobs/:id/release', async (req) => {
    const actor = await operator(req);
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    return { data: service.releaseReconciliation(actor.userId, id, req.body) };
  });
  app.get('/api/v1/admin/audit', async (req) => {
    await operator(req);
    return { data: service.auditLog(req.query) };
  });
}

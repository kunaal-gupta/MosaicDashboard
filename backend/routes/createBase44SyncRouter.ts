import express from 'express';
import { Base44SyncService, SyncError } from '../services/base44SyncService.js';
import type { SyncChoice } from '../services/base44SyncModel.js';

export function createBase44SyncRouter(
  base44Sync: Base44SyncService,
  authenticate: express.RequestHandler,
  authorize: express.RequestHandler
) {
  const router = express.Router();
  router.use(authenticate, authorize);
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  const wrap =
    (handler: express.RequestHandler): express.RequestHandler =>
    async (req, res, next) => {
      try {
        await handler(req, res, next);
      } catch (error) {
        res.status(error instanceof SyncError ? error.status : 500).json({
          error:
            error instanceof SyncError
              ? error.message
              : 'Synchronization request failed. Refresh the preview or check the job report.'
        });
      }
    };
  const owner = (req: express.Request) => req.user!.id!;
  const param = (req: express.Request, key: string) => String(req.params[key]);
  const isUuid = (value: unknown): value is string =>
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
  router.param('id', (_req, res, next, id) => {
    if (!isUuid(id)) {
      res.status(400).json({ error: 'Invalid preview or job ID.' });
      return;
    }
    next();
  });
  router.post(
    ['/preview', '/prepare'],
    wrap(async (req, res) => {
      const choices = req.body?.choices ?? [];
      if (
        !Array.isArray(choices) ||
        choices.length > 10000 ||
        choices.some(
          (choice: SyncChoice) =>
            !choice ||
            typeof choice.sourceId !== 'string' ||
            typeof choice.selected !== 'boolean' ||
            typeof choice.create !== 'boolean' ||
            (choice.targetId !== undefined && !isUuid(choice.targetId)) ||
            !Array.isArray(choice.interiors) ||
            choice.interiors.some(
              (interior) =>
                !interior ||
                typeof interior.key !== 'string' ||
                typeof interior.name !== 'string' ||
                interior.name.length > 100 ||
                typeof interior.selected !== 'boolean'
            )
        )
      )
        throw new SyncError('Invalid preview choices.', 400);
      if (req.body?.previewId !== undefined && !isUuid(req.body.previewId))
        throw new SyncError('Invalid preview ID.', 400);
      if (req.path === '/prepare') {
        res.status(202).json(base44Sync.prepare(owner(req), choices, req.body?.previewId));
        return;
      }
      res.json(await base44Sync.preview(owner(req), choices, req.body?.previewId));
    })
  );
  router.get(
    '/preparations/:id',
    wrap(async (req, res) => {
      res.json(base44Sync.preparation(owner(req), param(req, 'id')));
    })
  );
  router.get(
    '/previews/:id/image',
    wrap(async (req, res) => {
      const image = await base44Sync.image(
        owner(req),
        param(req, 'id'),
        String(req.query.source || ''),
        String(req.query.interior || ''),
        String(req.query.image || '')
      );
      res
        .type(image.extension === 'jpg' ? 'image/jpeg' : `image/${image.extension}`)
        .send(image.bytes);
    })
  );
  router.post(
    '/confirm',
    wrap(async (req, res) => {
      if (req.body?.confirmed !== true || !isUuid(req.body?.previewId))
        throw new SyncError('Explicit confirmation and a valid preview are required.', 400);
      res.status(202).json(await base44Sync.confirm(owner(req), req.body.previewId));
    })
  );
  router.get(
    '/jobs/:id',
    wrap(async (req, res) => {
      res.json(await base44Sync.job(owner(req), param(req, 'id')));
    })
  );
  router.post(
    '/jobs/:id/retry-preview',
    wrap(async (req, res) => {
      res.json(await base44Sync.retry(owner(req), param(req, 'id')));
    })
  );
  return router;
}

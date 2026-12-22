import { convertLegacyFloorPlanPdfs } from './services/floorPlanPdf.js';
import './env.js'; // Must load before services read server configuration.
import {cleanAnonymousUsage} from './services/anonymousUsage.js';
import {createAnonymousUsageRouter} from './routes/createAnonymousUsageRouter.js';
import {CommunityAmenityService} from './services/communityAmenities.js';
import {createCommunityAmenitiesRouter} from './routes/createCommunityAmenitiesRouter.js';
import {requireAuth,requireSuperAdmin} from './middleware/auth.js';
// src/server.ts
import agentClientsRoutes from './routes/agentClientsRoutes.js';
import { adminNotifications } from './services/adminNotifications.js';

import express from 'express';
import cors from 'cors';
import compression from 'compression';
import path from 'path';

import adminNotificationsRoutes from './routes/adminNotificationsRoutes.js';
import adminOverviewRoutes from './routes/adminOverviewRoutes.js';
import { advanceConstructionStages } from './services/constructionStageService.js';
import initDb from './initDB.js';
import authRoutes from './routes/authRoutes.js';
import inventoryRoutes from './routes/inventoryRoutes.js';
import modelRoutes from './routes/modelRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import userRoutes from './routes/usersRoutes.js';
import propertiesRoutes from './routes/propertiesRoutes.js';
import transactionsRoutes from './routes/transactionsRoutes.js';
import adminDataRoutes from './routes/adminDataRoutes.js';
import reportDownloadRoutes from './routes/reportDownloadRoutes.js';
import favoritesRoutes from './routes/favoritesRoutes.js';
import clientInvitesRoutes from './routes/clientInvitesRoutes.js';
import inquiryRoutes from './routes/inquiryRoutes.js';
import propertyNotesRoutes from './routes/propertyNotesRoutes.js';
import hotlistRoutes from './routes/hotlistRoutes.js';
import announcementRoutes from './routes/announcementRoutes.js';
import { cleanupExpiredOtps } from './services/otpCleanup.js';
import { cleanupAuthenticationHistory } from './services/authRetention.js';
import {
  executeScheduledBuildbaseSync
} from './services/buildbaseSyncService.js';
import {pool} from "./db.js";
import { filterNheInventory, NHE_INVENTORY_QUERY } from './services/nheInventoryService.js';

const recordNheApiCall = async ({
  statusCode,
  responseCount = null,
  durationMs,
  callerIp,
  userAgent,
  errorMessage = null,
  responseData
}: {
  statusCode: number;
  responseCount?: number | null;
  durationMs: number;
  callerIp?: string;
  userAgent?: string;
  errorMessage?: string | null;
  responseData?: Record<string, unknown>[];
}) => {
  try {
    const { rows } = await pool.query(
      `INSERT INTO nhe_api_call_logs (
         status_code, response_count, duration_ms, caller_ip, user_agent, error_message
       ) VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING call_id, requested_at`,
      [statusCode, responseCount, durationMs, callerIp || null, userAgent || null, errorMessage]
    );

    if (statusCode === 200 && responseData) {
      await pool.query(
        `INSERT INTO nhe_api_last_response (
           snapshot_id, call_id, requested_at, response_count, response_data
         ) VALUES (1, $1, $2, $3, $4::jsonb)
         ON CONFLICT (snapshot_id) DO UPDATE SET
           call_id = EXCLUDED.call_id,
           requested_at = EXCLUDED.requested_at,
           response_count = EXCLUDED.response_count,
           response_data = EXCLUDED.response_data`,
        [rows[0].call_id, rows[0].requested_at, responseCount, JSON.stringify(responseData)]
      );
    }
  } catch (error) {
    // API observability must never make the consumer request fail.
    console.error('Failed to record NHE inventory API call:', error);
  }
};

const startServer = async () => {
  try {
    await initDb();
    console.log('✅ DB initialized');

    const app = express();
    // Listing payloads are large, repetitive JSON; gzip cuts them by about 90%.
    app.use(compression());

    app.get("/api/nhe/inventory", async (req, res) => {
      const startedAt = Date.now();
      const callerIp = String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim();
      const userAgent = req.get('user-agent') || undefined;

      try {
        const apiKey = req.header("x-api-key");

        if (!apiKey || apiKey !== process.env.BASE44_API_KEY) {
          await recordNheApiCall({
            statusCode: 401,
            durationMs: Date.now() - startedAt,
            callerIp,
            userAgent,
            errorMessage: 'Unauthorized'
          });
          return res.status(401).json({
            error: "Unauthorized"
          });
        }

        const result = await pool.query(NHE_INVENTORY_QUERY);
        const inventory = filterNheInventory(result.rows);

        await recordNheApiCall({
          statusCode: 200,
          responseCount: inventory.length,
          durationMs: Date.now() - startedAt,
          callerIp,
          userAgent,
          responseData: inventory
        });

        return res.json({
          success: true,
          count: inventory.length,
          data: inventory
        });

      } catch (error) {
        console.error("NHE inventory API error:", error);

        await recordNheApiCall({
          statusCode: 500,
          durationMs: Date.now() - startedAt,
          callerIp,
          userAgent,
          errorMessage: error instanceof Error ? error.message : 'Failed to retrieve inventory'
        });

        return res.status(500).json({
          success: false,
          error: "Failed to retrieve inventory"
        });
      }
    });

    const allowedOrigins =
      process.env.NODE_ENV === 'production'
        ? ['https://radarre.tech']
        : ['http://localhost:5173'];

    app.use(
      cors({
        origin: allowedOrigins,
        credentials: true,
      })
    );

    app.use(express.json({ limit: '50mb' }));
    app.use(express.urlencoded({ extended: true, limit: '50mb' }));

    app.use(
      '/uploads',
      express.static(path.join(process.cwd(), 'uploads'))
    );

    app.get('/api/health', (_req, res) => {
      res.json({
        status: 'ok',
        env: process.env.NODE_ENV,
      });
    });

    // IMPORTANT: routes mounted WITHOUT /api
    // server.ts
    app.use('/api/admin-notifications', adminNotificationsRoutes);
    app.use('/api/anonymous-usage',createAnonymousUsageRouter(pool,requireAuth));
    app.use('/api/admin-overview', adminOverviewRoutes);
    app.use('/api/auth', authRoutes);
    const communityAmenities=new CommunityAmenityService(pool);
    app.use('/api/community-amenities',createCommunityAmenitiesRouter(pool,communityAmenities,requireAuth,requireSuperAdmin));
    app.use('/api/inventory', inventoryRoutes);
    app.use('/api/models', modelRoutes);
    app.use('/api/analytics', analyticsRoutes);
    app.use('/api/users', userRoutes);
    app.use('/api/properties', propertiesRoutes);
    app.use('/api/transactions', transactionsRoutes);
    app.use('/api/admin-data', adminDataRoutes);
    app.use('/api/report-downloads', reportDownloadRoutes);
    app.use('/api/favorites', favoritesRoutes);
    app.use('/api/client-invites', clientInvitesRoutes);
    app.use('/api/agent-clients', agentClientsRoutes);
    app.use('/api/inquiries', inquiryRoutes);
    app.use('/api/property-notes', propertyNotesRoutes);
    app.use('/api/hotlist', hotlistRoutes);
    app.use('/api/announcements', announcementRoutes);


    const PORT = Number(process.env.PORT || 3001);

    app.listen(PORT, '0.0.0.0', () => {
      communityAmenities.start();
      void convertLegacyFloorPlanPdfs(pool).catch(() => console.error('Legacy floor-plan PDF conversion could not run.'));
      const pruneUsage=()=>cleanAnonymousUsage(pool).catch(()=>console.error('Anonymous usage retention cleanup failed'));
      void pruneUsage();setInterval(()=>void pruneUsage(),24*60*60*1000);
      console.log(`🔥 SERVER LISTENING ON ${PORT}`);
      const notifications = async () => {
        try { await adminNotifications.dailyReport(); }
        finally { await adminNotifications.processQueue(); }
      };
      notifications().catch(() => console.error('Admin notification processing failed'));
      setInterval(() => { notifications().catch(() => console.error('Admin notification processing failed')); }, 60000);
      const checkConstructionStages = () => advanceConstructionStages().catch((error) => {
        console.error('Construction stage progression failed:', error);
      });
      void checkConstructionStages();
      setInterval(checkConstructionStages, 60 * 1000);

      cleanupExpiredOtps();
      setInterval(cleanupExpiredOtps, 60 * 60 * 1000);

      cleanupAuthenticationHistory().catch((error) => {
        console.error('Initial authentication retention cleanup failed:', error);
      });
      setInterval(() => {
        cleanupAuthenticationHistory().catch((error) => {
          console.error('Scheduled authentication retention cleanup failed:', error);
        });
      }, 24 * 60 * 60 * 1000);

      executeScheduledBuildbaseSync().catch((error) => {
        console.error('Initial scheduled BuildBase check failed:', error);
      });
      setInterval(() => {
        executeScheduledBuildbaseSync().catch((error) => {
          console.error('Scheduled BuildBase check failed:', error);
        });
      }, 60 * 1000);
    });

  } catch (err) {
    console.error('❌ Server startup failed:', err);
    process.exit(1);
  }
};

startServer();

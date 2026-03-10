import { Router } from 'express';
import crypto from 'crypto';
import { pool } from '../db.js';
import { sendClientInviteEmail } from '../services/emailService.js';

const router = Router();

const normalizePermissions = (input: any) => {
  const inventoryAccess = Boolean(input?.inventoryAccess ?? true);
  const analyticsAccess = Boolean(input?.analyticsAccess ?? false);

  const normalizeList = (value: any) => {
    if (!Array.isArray(value)) return [];
    const cleaned = value
      .map((item) => String(item || '').trim())
      .filter(Boolean);
    return Array.from(new Set(cleaned));
  };

  const inventoryCommunities = normalizeList(input?.inventoryCommunities);
  const analyticsCommunities = normalizeList(input?.analyticsCommunities);

  return {
    inventoryAccess,
    analyticsAccess,
    inventoryCommunities: inventoryAccess ? inventoryCommunities : [],
    analyticsCommunities: analyticsAccess ? analyticsCommunities : [],
  };
};

const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

const getAppBaseUrl = (req: any): string => {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/$/, '');
  }

  const originHeader = String(req.headers.origin || '').trim();
  if (originHeader) {
    return originHeader.replace(/\/$/, '');
  }

  const refererHeader = String(req.headers.referer || '').trim();
  if (refererHeader) {
    try {
      const parsed = new URL(refererHeader);
      return parsed.origin.replace(/\/$/, '');
    } catch {
      // ignore invalid header and continue fallback chain
    }
  }

  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  if (forwardedProto && forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`.replace(/\/$/, '');
  }

  const host = String(req.headers.host || '').trim();
  if (host) {
    const protocol = req.protocol || 'https';
    return `${protocol}://${host}`.replace(/\/$/, '');
  }

  return 'https://radarre.tech';
};

router.get('/', async (req, res) => {
  try {
    const agentId = String(req.query.agentId || '').trim();
    if (!agentId) {
      return res.status(400).json({ message: 'agentId is required' });
    }

    const { rows } = await pool.query(
      `
      SELECT
        ci.invite_id,
        ci.invite_email,
        ci.client_name,
        ci.status,
        ci.permissions,
        ci.expires_at,
        ci.accepted_at,
        ci.created_at,
        ci.accepted_client_id,
        u.full_name AS accepted_client_name
      FROM public.client_invites ci
      LEFT JOIN public.users u ON u.userid = ci.accepted_client_id
      WHERE ci.agent_id = $1
      ORDER BY ci.created_at DESC
      LIMIT 200
      `,
      [agentId]
    );

    return res.json(rows.map((row) => ({
      inviteId: row.invite_id,
      email: row.invite_email,
      clientName: row.client_name,
      status: row.status,
      permissions: row.permissions,
      expiresAt: row.expires_at,
      acceptedAt: row.accepted_at,
      createdAt: row.created_at,
      acceptedClientId: row.accepted_client_id,
      acceptedClientName: row.accepted_client_name,
    })));
  } catch (error: any) {
    console.error('FAILED TO LIST CLIENT INVITES', error);
    return res.status(500).json({ message: error.message || 'Failed to load invites' });
  }
});

router.post('/', async (req, res) => {
  try {
    const agentId = String(req.body.agentId || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const clientName = String(req.body.clientName || '').trim() || null;

    if (!agentId || !email) {
      return res.status(400).json({ message: 'agentId and email are required' });
    }

    const agentResult = await pool.query(
      `SELECT userid, full_name, email FROM public.users WHERE userid = $1 AND access_role IN ('Agent', 'SuperAdmin') LIMIT 1`,
      [agentId]
    );

    if (!agentResult.rowCount) {
      return res.status(404).json({ message: 'Agent not found' });
    }

    const permissions = normalizePermissions(req.body.permissions);
    if (!permissions.inventoryAccess && !permissions.analyticsAccess) {
      return res.status(400).json({ message: 'At least one access scope must be enabled' });
    }

    const token = crypto.randomBytes(24).toString('hex');
    const tokenHash = hashToken(token);
    const expiresInDaysRaw = Number(req.body.expiresInDays ?? 7);
    const expiresInDays = Number.isFinite(expiresInDaysRaw)
      ? Math.max(1, Math.min(30, Math.floor(expiresInDaysRaw)))
      : 7;

    const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);

    const inserted = await pool.query(
      `
      INSERT INTO public.client_invites (
        agent_id,
        invite_email,
        invite_token_hash,
        client_name,
        permissions,
        expires_at
      )
      VALUES ($1, $2, $3, $4, $5::jsonb, $6)
      RETURNING invite_id, invite_email, client_name, status, permissions, expires_at, created_at
      `,
      [agentId, email, tokenHash, clientName, JSON.stringify(permissions), expiresAt]
    );

    const appUrl = getAppBaseUrl(req);
    const inviteLink = `${appUrl}/?invite=${token}`;

    await sendClientInviteEmail({
      to: email,
      inviteLink,
      clientName,
      agentName: agentResult.rows[0].full_name,
      expiresAt,
      permissions,
    });

    return res.status(201).json({
      invite: {
        inviteId: inserted.rows[0].invite_id,
        email: inserted.rows[0].invite_email,
        clientName: inserted.rows[0].client_name,
        status: inserted.rows[0].status,
        permissions: inserted.rows[0].permissions,
        expiresAt: inserted.rows[0].expires_at,
        createdAt: inserted.rows[0].created_at,
      },
      inviteLink,
    });
  } catch (error: any) {
    console.error('FAILED TO CREATE CLIENT INVITE', error);
    return res.status(500).json({ message: error.message || 'Failed to create invite' });
  }
});

router.get('/validate/:token', async (req, res) => {
  try {
    const token = String(req.params.token || '').trim();
    if (!token) {
      return res.status(400).json({ message: 'Token is required' });
    }

    const tokenHash = hashToken(token);
    const result = await pool.query(
      `
      SELECT
        ci.invite_id,
        ci.invite_email,
        ci.client_name,
        ci.permissions,
        ci.status,
        ci.expires_at,
        ci.agent_id,
        u.full_name AS agent_name,
        u.email AS agent_email
      FROM public.client_invites ci
      JOIN public.users u ON u.userid = ci.agent_id
      WHERE ci.invite_token_hash = $1
      LIMIT 1
      `,
      [tokenHash]
    );

    const invite = result.rows[0];
    if (!invite) {
      return res.status(404).json({ message: 'Invite not found' });
    }

    if (invite.status !== 'PENDING') {
      return res.status(400).json({ message: `Invite is ${invite.status.toLowerCase()}` });
    }

    if (new Date(invite.expires_at).getTime() <= Date.now()) {
      await pool.query(
        `UPDATE public.client_invites SET status = 'EXPIRED', updated_at = now() WHERE invite_id = $1`,
        [invite.invite_id]
      );
      return res.status(400).json({ message: 'Invite has expired' });
    }

    return res.json({
      inviteId: invite.invite_id,
      email: invite.invite_email,
      clientName: invite.client_name,
      permissions: invite.permissions,
      expiresAt: invite.expires_at,
      agentId: invite.agent_id,
      agentName: invite.agent_name,
      agentEmail: invite.agent_email,
    });
  } catch (error: any) {
    console.error('FAILED TO VALIDATE INVITE', error);
    return res.status(500).json({ message: error.message || 'Failed to validate invite' });
  }
});

router.post('/accept/:token', async (req, res) => {
  const client = await pool.connect();
  try {
    const token = String(req.params.token || '').trim();
    const fullName = String(req.body.fullName || '').trim();
    const phone = String(req.body.phone || '').trim() || null;
    const company = String(req.body.company || '').trim() || null;

    if (!token || !fullName) {
      return res.status(400).json({ message: 'Token and fullName are required' });
    }

    const tokenHash = hashToken(token);

    await client.query('BEGIN');

    const inviteResult = await client.query(
      `
      SELECT *
      FROM public.client_invites
      WHERE invite_token_hash = $1
      FOR UPDATE
      `,
      [tokenHash]
    );

    const invite = inviteResult.rows[0];
    if (!invite) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Invite not found' });
    }

    if (invite.status !== 'PENDING') {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: `Invite is ${String(invite.status).toLowerCase()}` });
    }

    if (new Date(invite.expires_at).getTime() <= Date.now()) {
      await client.query(
        `UPDATE public.client_invites SET status = 'EXPIRED', updated_at = now() WHERE invite_id = $1`,
        [invite.invite_id]
      );
      await client.query('COMMIT');
      return res.status(400).json({ message: 'Invite has expired' });
    }

    let targetUserId: string;

    const existingUserResult = await client.query(
      `SELECT * FROM public.users WHERE LOWER(email) = LOWER($1) LIMIT 1 FOR UPDATE`,
      [invite.invite_email]
    );

    if (existingUserResult.rowCount) {
      const existingUser = existingUserResult.rows[0];
      targetUserId = existingUser.userid;

      await client.query(
        `
        UPDATE public.users
        SET
          full_name = COALESCE(NULLIF($1, ''), full_name),
          phone_number = COALESCE($2, phone_number),
          company = COALESCE($3, company),
          access_role = 'Builder/Client',
          status = 'Active',
          updated_at = now()
        WHERE userid = $4
        `,
        [fullName, phone, company, targetUserId]
      );
    } else {
      const nextIdResult = await client.query(
        `
        SELECT
          CASE
            WHEN COUNT(*) = 0 THEN 'U0000001'
            ELSE 'U' || LPAD((MAX(SUBSTRING(userid FROM 2)::INT) + 1)::TEXT, 7, '0')
          END AS next_id
        FROM public.users
        `
      );

      targetUserId = nextIdResult.rows[0].next_id;

      await client.query(
        `
        INSERT INTO public.users (
          userid,
          email,
          full_name,
          phone_number,
          company,
          access_role,
          status,
          license_number
        )
        VALUES ($1, $2, $3, $4, $5, 'Builder/Client', 'Active', 'N/A')
        `,
        [targetUserId, invite.invite_email, fullName, phone, company]
      );
    }

    await client.query(
      `
      INSERT INTO public.agent_client_access (
        agent_id,
        client_id,
        permissions,
        source_invite_id,
        status
      )
      VALUES ($1, $2, $3::jsonb, $4, 'ACTIVE')
      ON CONFLICT (agent_id, client_id)
      DO UPDATE
      SET
        permissions = EXCLUDED.permissions,
        source_invite_id = EXCLUDED.source_invite_id,
        status = 'ACTIVE',
        updated_at = now()
      `,
      [invite.agent_id, targetUserId, JSON.stringify(invite.permissions), invite.invite_id]
    );

    await client.query(
      `
      UPDATE public.client_invites
      SET
        status = 'ACCEPTED',
        accepted_at = now(),
        accepted_client_id = $2,
        updated_at = now()
      WHERE invite_id = $1
      `,
      [invite.invite_id, targetUserId]
    );

    await client.query('COMMIT');

    return res.json({
      success: true,
      clientUserId: targetUserId,
      email: invite.invite_email,
    });
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('FAILED TO ACCEPT INVITE', error);
    return res.status(500).json({ message: error.message || 'Failed to accept invite' });
  } finally {
    client.release();
  }
});

export default router;

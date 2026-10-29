import { requireAuth } from '../middleware/auth.js';
import { requireInviteOwner } from '../middleware/inviteOwner.js';
import { Router } from 'express';
import crypto from 'crypto';
import { pool } from '../db.js';
import { sendClientInviteEmail } from '../services/emailService.js';
import { upload } from '../middleware/upload.js';

const router = Router();
router.use((_req,res,next)=>{res.setHeader('Cache-Control','no-store');next();});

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

router.get('/', requireAuth, requireInviteOwner, async (req, res) => {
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
        ci.invite_access_role,
        ci.inviter_full_name,
        ci.inviter_email,
        ci.invite_company,
        ci.status,
        ci.permissions,
        ci.accepted_at,
          ci.updated_at,
        ci.created_at,
        ci.accepted_client_id,
        u.full_name AS accepted_client_name,
        u.company AS accepted_client_company
      FROM public.client_invites ci
      LEFT JOIN public.users u ON u.userid = ci.accepted_client_id
      WHERE ci.agent_id = $1
      ORDER BY ci.created_at DESC
      `,
      [agentId]
    );

    return res.json(rows.map((row) => ({
      inviteId: row.invite_id,
      email: row.invite_email,
      clientName: row.client_name,
      inviteAccessRole: row.invite_access_role,
      inviterFullName: row.inviter_full_name,
      inviterEmail: row.inviter_email,
      company: row.invite_company,
      status: row.status,
      permissions: row.permissions,
        updatedAt: row.updated_at,
      acceptedAt: row.accepted_at,
      createdAt: row.created_at,
      acceptedClientId: row.accepted_client_id,
      acceptedClientName: row.accepted_client_name,
      acceptedClientCompany: row.accepted_client_company,
    })));
  } catch (error: any) {
    console.error('FAILED TO LIST CLIENT INVITES', error);
    return res.status(500).json({ message: error.message || 'Failed to load invites' });
  }
});

router.post('/', requireAuth, requireInviteOwner, async (req, res) => {
  try {
    const agentId = String(req.body.agentId || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const clientName = String(req.body.clientName || '').trim() || null;
    const inviteAccessRole = String(req.body.inviteAccessRole || 'Builder/Client').trim();
    const inviterFullName = String(req.body.inviterFullName || '').trim() || null;
    const inviterEmail = String(req.body.inviterEmail || '').trim() || null;
    const company = String(req.body.company || '').trim() || null;

    if (!agentId || !email) {
      return res.status(400).json({ message: 'agentId and email are required' });
    }

    const agentResult = await pool.query(
      `SELECT userid, full_name, email FROM public.users WHERE userid = $1 AND access_role IN ('Agent', 'Admin', 'SuperAdmin') LIMIT 1`,
      [agentId]
    );

    if (!agentResult.rowCount) {
      return res.status(404).json({ message: 'Agent not found' });
    }

    if (!['Agent', 'Builder/Client'].includes(inviteAccessRole)) {
      return res.status(400).json({ message: 'Invalid access role selected' });
    }
    const inviteAccessRoleTyped = inviteAccessRole as 'Agent' | 'Builder/Client';

    const existingUserResult = await pool.query(
      `SELECT userid, access_role FROM public.users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email]
    );

    if (existingUserResult.rowCount) {
      const existingUserRole = String(existingUserResult.rows[0].access_role || '');
      if (['SuperAdmin', 'Admin', 'Agent'].includes(existingUserRole)) {
        return res.status(409).json({ message: "You can't invite a superadmin or agent" });
      }
    }

    const existingInviteResult = await pool.query(
      `
      SELECT invite_id, status
      FROM public.client_invites
      WHERE LOWER(invite_email) = LOWER($1)
      LIMIT 1
      `,
      [email]
    );

    if (existingInviteResult.rowCount) {
      const existingInvite = existingInviteResult.rows[0];
      if (existingInvite.status === 'PENDING') {
        return res.status(409).json({ message: 'Invite already sent to user, pending acceptance' });
      }
      if (existingInvite.status === 'ACCEPTED') {
        return res.status(409).json({ message: 'User already accepted invitation' });
      }
      if (existingInvite.status === 'REVOKED') {
        return res.status(409).json({ message: 'His access is already revoked, please use resend button' });
      }
    }

    const permissions = normalizePermissions(req.body.permissions);
    if (!permissions.inventoryAccess && !permissions.analyticsAccess) {
      return res.status(400).json({ message: 'At least one access scope must be enabled' });
    }

    const token = crypto.randomBytes(24).toString('hex');
    const tokenHash = hashToken(token);

    const inserted = await pool.query(
      `
      INSERT INTO public.client_invites (
        agent_id,
        invite_email,
        invite_token_hash,
        client_name,
        invite_access_role,
        inviter_full_name,
        inviter_email,
        invite_company,
        permissions
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
      RETURNING invite_id, invite_email, client_name, invite_access_role, inviter_full_name, inviter_email, invite_company, status, permissions, created_at, updated_at
      `,
      [agentId, email, tokenHash, clientName, inviteAccessRoleTyped, inviterFullName, inviterEmail, company, JSON.stringify(permissions)]
    );

    const appUrl = getAppBaseUrl(req);
    const inviteLink = `${appUrl}/?invite=${token}`;

    await sendClientInviteEmail({
      to: email,
      inviteLink,
      clientName,
      inviteAccessRole: inviteAccessRoleTyped,
      inviterFullName,
      inviterEmail,
      agentName: agentResult.rows[0].full_name,
      permissions,
    });

    return res.status(201).json({
      invite: {
        inviteId: inserted.rows[0].invite_id,
        email: inserted.rows[0].invite_email,
        clientName: inserted.rows[0].client_name,
        inviteAccessRole: inserted.rows[0].invite_access_role,
        inviterFullName: inserted.rows[0].inviter_full_name,
        inviterEmail: inserted.rows[0].inviter_email,
        company: inserted.rows[0].invite_company,
        status: inserted.rows[0].status,
        permissions: inserted.rows[0].permissions,
        createdAt: inserted.rows[0].created_at,
        updatedAt: inserted.rows[0].updated_at,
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
        ci.invite_access_role,
        ci.inviter_full_name,
        ci.inviter_email,
        ci.invite_company,
        ci.permissions,
        ci.status,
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

    return res.json({
      inviteId: invite.invite_id,
      email: invite.invite_email,
      clientName: invite.client_name,
      inviteAccessRole: invite.invite_access_role,
      inviterFullName: invite.inviter_full_name,
      inviterEmail: invite.inviter_email,
      company: invite.invite_company,
      permissions: invite.permissions,
      agentId: invite.agent_id,
      agentName: invite.agent_name,
      agentEmail: invite.agent_email,
    });
  } catch (error: any) {
    console.error('FAILED TO VALIDATE INVITE', error);
    return res.status(500).json({ message: error.message || 'Failed to validate invite' });
  }
});

router.post('/accept/:token', upload.single('profilePhoto'), async (req, res) => {
  const client = await pool.connect();
  try {
    const token = String(req.params.token || '').trim();
    const fullName = String(req.body.fullName || '').trim();
    const phone = String(req.body.phone || '').trim();
    const location = String(req.body.location || '').trim();
    const professionalRoleInput = String(req.body.professionalRole || '').trim();
    const company = String(req.body.company || '').trim() || null;
    const profilePhotoFile = req.file as Express.Multer.File | undefined;
    const profilePhotoUrl = profilePhotoFile ? `/uploads/users/${profilePhotoFile.filename}` : null;

    if (!token || !fullName || !phone || !location) {
      return res.status(400).json({ message: 'fullName, phone, and location are required' });
    }

    if (professionalRoleInput && !['Agent', 'Buyer Client', 'Property Builder'].includes(professionalRoleInput)) {
      return res.status(400).json({ message: 'Invalid professional role selected' });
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

    const professionalRole = invite.invite_access_role === 'Builder/Client'
      ? 'Buyer Client'
      : (professionalRoleInput || 'Agent');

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
          access_role = $5,
          professional_role = $6,
          location = $7,
          profile_photo = COALESCE($8, profile_photo),
          status = 'Active',
          updated_at = now()
        WHERE userid = $4
        `,
        [fullName, phone, company, targetUserId, invite.invite_access_role, professionalRole, location, profilePhotoUrl]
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
          professional_role,
          status,
          location,
          profile_photo,
          license_number
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'Active', $8, $9, 'N/A')
        `,
        [targetUserId, invite.invite_email, fullName, phone, company, invite.invite_access_role, professionalRole, location, profilePhotoUrl]
      );
    }

    if (invite.invite_access_role === 'Builder/Client') {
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
    }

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

router.post('/:inviteId/resend', requireAuth, requireInviteOwner, async (req, res) => {
  try {
    const inviteId = String(req.params.inviteId || '').trim();
    const agentId = String(req.body.agentId || '').trim();

    if (!inviteId || !agentId) {
      return res.status(400).json({ message: 'inviteId and agentId are required' });
    }

    const result = await pool.query(
      `
      SELECT
        ci.*,
        u.full_name AS agent_name
      FROM public.client_invites ci
      JOIN public.users u ON u.userid = ci.agent_id
      WHERE ci.invite_id = $1 AND ci.agent_id = $2
      LIMIT 1
      `,
      [inviteId, agentId]
    );

    const invite = result.rows[0];
    if (!invite) {
      return res.status(404).json({ message: 'Invite not found' });
    }

    if (!['PENDING', 'REVOKED'].includes(invite.status)) {
      return res.status(400).json({ message: 'Only pending or revoked invites can be resent' });
    }

    const token = crypto.randomBytes(24).toString('hex');
    const tokenHash = hashToken(token);

    await pool.query(
      `
      UPDATE public.client_invites
      SET invite_token_hash = $2, status = 'PENDING', accepted_at = NULL, updated_at = now()
      WHERE invite_id = $1
      `,
      [inviteId, tokenHash]
    );

    if (invite.accepted_client_id) {
      await pool.query(
        `UPDATE public.users SET status = 'Active', updated_at = now() WHERE userid = $1`,
        [invite.accepted_client_id]
      );

      await pool.query(
        `
        UPDATE public.agent_client_access
        SET status = 'ACTIVE', updated_at = now()
        WHERE source_invite_id = $1 OR (agent_id = $2 AND client_id = $3)
        `,
        [inviteId, agentId, invite.accepted_client_id]
      );
    }

    const inviteLink = `${getAppBaseUrl(req)}/?invite=${token}`;

    await sendClientInviteEmail({
      to: invite.invite_email,
      inviteLink,
      clientName: invite.client_name,
      inviteAccessRole: invite.invite_access_role,
      inviterFullName: invite.inviter_full_name,
      inviterEmail: invite.inviter_email,
      agentName: invite.agent_name,
      permissions: invite.permissions,
    });

    return res.json({ success: true, inviteLink });
  } catch (error: any) {
    console.error('FAILED TO RESEND INVITE', error);
    return res.status(500).json({ message: error.message || 'Failed to resend invite' });
  }
});

router.post('/:inviteId/revoke', requireAuth, requireInviteOwner, async (req, res) => {
  const client = await pool.connect();
  try {
    const inviteId = String(req.params.inviteId || '').trim();
    const agentId = String(req.body.agentId || '').trim();

    if (!inviteId || !agentId) {
      return res.status(400).json({ message: 'inviteId and agentId are required' });
    }

    await client.query('BEGIN');

    const result = await client.query(
      `
      SELECT *
      FROM public.client_invites
      WHERE invite_id = $1 AND agent_id = $2
      FOR UPDATE
      `,
      [inviteId, agentId]
    );

    const invite = result.rows[0];
    if (!invite) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Invite not found' });
    }

    if (invite.status === 'REVOKED') {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Invite already revoked' });
    }

    await client.query(
      `
      UPDATE public.client_invites
      SET status = 'REVOKED', updated_at = now()
      WHERE invite_id = $1
      `,
      [inviteId]
    );

    if (invite.accepted_client_id) {
      await client.query(
        `UPDATE public.users SET status = 'Inactive', updated_at = now() WHERE userid = $1`,
        [invite.accepted_client_id]
      );

      await client.query(
        `
        UPDATE public.agent_client_access
        SET status = 'REVOKED', updated_at = now()
        WHERE source_invite_id = $1 OR (agent_id = $2 AND client_id = $3)
        `,
        [inviteId, agentId, invite.accepted_client_id]
      );
    }

    await client.query('COMMIT');
    return res.json({ success: true });
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('FAILED TO REVOKE INVITE', error);
    return res.status(500).json({ message: error.message || 'Failed to revoke invite' });
  } finally {
    client.release();
  }
});

export default router;

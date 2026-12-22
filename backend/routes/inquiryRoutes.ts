import { adminNotifications } from '../services/adminNotifications.js';
import { Router } from 'express';
import { sendInventoryInquiryEmails, sendInquiryRoutingTest } from '../services/emailService.js';
import { pool } from '../db.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';

const router = Router();

const normalizeString = (value: unknown) => String(value ?? '').trim();
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalizeRecipients = (value: unknown) => {
  const values = Array.isArray(value) ? value : String(value ?? '').split(/[\n,;]/);
  return [...new Set(values.map(item => normalizeString(item).toLowerCase()).filter(Boolean))];
};

router.post('/settings/test',requireAuth,requireSuperAdmin,async (_req,res)=>{
  try {await sendInquiryRoutingTest();res.json({message:'Test email sent to the saved To, CC and BCC recipients.'});}
  catch {res.status(502).json({error:'Test email failed. Verify saved recipients, the no-reply mailbox and Azure Mail.Send permission.'});}
});

router.get('/settings', requireAuth, requireSuperAdmin, async (_req, res) => {
  const result = await pool.query(`
    SELECT to_recipients AS "to", cc_recipients AS "cc", bcc_recipients AS "bcc", updated_at AS "updatedAt"
    FROM public.inquiry_email_settings WHERE settings_id = 1
  `);
  return res.json(result.rows[0] ?? { to: ['technology@radarre.com'], cc: [], bcc: [] });
});

router.put('/settings', requireAuth, requireSuperAdmin, async (req, res) => {
  const recipients = {
    to: normalizeRecipients(req.body?.to),
    cc: normalizeRecipients(req.body?.cc),
    bcc: normalizeRecipients(req.body?.bcc),
  };
  const invalid = Object.entries(recipients).flatMap(([field, addresses]) =>
    addresses.filter(address => !emailRegex.test(address)).map(address => ({ field, address }))
  );
  if (!recipients.to.length) {
    return res.status(400).json({ error: 'Add at least one To recipient.' });
  }
  if (invalid.length) {
    return res.status(400).json({ error: `Invalid email address: ${invalid[0].address}` });
  }

  const result = await pool.query(`
    INSERT INTO public.inquiry_email_settings
      (settings_id, to_recipients, cc_recipients, bcc_recipients, updated_at, updated_by_user_id, updated_by_email)
    VALUES (1, $1, $2, $3, now(), $4, $5)
    ON CONFLICT (settings_id) DO UPDATE SET
      to_recipients = EXCLUDED.to_recipients,
      cc_recipients = EXCLUDED.cc_recipients,
      bcc_recipients = EXCLUDED.bcc_recipients,
      updated_at = now(),
      updated_by_user_id = EXCLUDED.updated_by_user_id,
      updated_by_email = EXCLUDED.updated_by_email
    RETURNING to_recipients AS "to", cc_recipients AS "cc", bcc_recipients AS "bcc", updated_at AS "updatedAt"
  `, [recipients.to, recipients.cc, recipients.bcc, req.user?.id, req.user?.email]);
  return res.json(result.rows[0]);
});

router.get('/admin', requireAuth, requireSuperAdmin, async (req, res) => {
  const search = normalizeString(req.query.search);
  const deliveryStatus = normalizeString(req.query.deliveryStatus);
  const params: string[] = [];
  const conditions: string[] = [];

  if (search) {
    params.push(`%${search}%`);
    conditions.push(`(
      full_name ILIKE $${params.length}
      OR email ILIKE $${params.length}
      OR phone ILIKE $${params.length}
      OR property_address ILIKE $${params.length}
      OR property_community ILIKE $${params.length}
      OR property_model ILIKE $${params.length}
    )`);
  }
  if (deliveryStatus && ['Pending', 'Sent', 'Failed'].includes(deliveryStatus)) {
    params.push(deliveryStatus);
    conditions.push(`email_delivery_status = $${params.length}`);
  }

  const result = await pool.query(`
    SELECT
      inquiry_id AS "inquiryId",
      full_name AS "fullName",
      email,
      phone,
      preferred_contact AS "preferredContact",
      timeline,
      home_type AS "homeType",
      message,
      property_id AS "propertyId",
      property_address AS "propertyAddress",
      property_community AS "propertyCommunity",
      property_model AS "propertyModel",
      property_list_price AS "propertyListPrice",
      property_building_type AS "propertyBuildingType",
      property_style AS "propertyStyle",
      property_beds AS "propertyBeds",
      property_baths AS "propertyBaths",
      property_size AS "propertySize",
      property_possession AS "propertyPossession",
      email_delivery_status AS "emailDeliveryStatus",
      email_delivery_error AS "emailDeliveryError",
      submitted_at AS "submittedAt",
      email_sent_at AS "emailSentAt"
    FROM public.inventory_inquiries
    ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
    ORDER BY submitted_at DESC
  `, params);

  return res.json({ inquiries: result.rows, total: result.rowCount ?? result.rows.length });
});


router.delete('/admin/:inquiryId', requireAuth, requireSuperAdmin, async (req, res) => {
  const inquiryId = normalizeString(req.params.inquiryId);
  if (!inquiryId) {
    return res.status(400).json({ error: 'Inquiry ID is required.' });
  }

  const result = await pool.query(`
    DELETE FROM public.inventory_inquiries
    WHERE inquiry_id = $1
    RETURNING inquiry_id AS "inquiryId"
  `, [inquiryId]);

  if (!result.rowCount) {
    return res.status(404).json({ error: 'Inquiry not found.' });
  }

  return res.json({ message: 'Inquiry deleted successfully.' });
});

router.post('/inventory', async (req, res) => {
  try {
    const inquiry = {
      fullName: normalizeString(req.body.fullName),
      email: normalizeString(req.body.email).toLowerCase(),
      phone: normalizeString(req.body.phone),
      preferredContact: normalizeString(req.body.preferredContact) || 'No preference',
      timeline: normalizeString(req.body.timeline) || 'Not sure yet',
      homeType: normalizeString(req.body.homeType) || 'No preference',
      message: normalizeString(req.body.message),
      property: {
        id: normalizeString(req.body.property?.id),
        address: normalizeString(req.body.property?.address),
        community: normalizeString(req.body.property?.community),
        model: normalizeString(req.body.property?.model),
        listPrice: Number(req.body.property?.listPrice || 0),
        buildingType: normalizeString(req.body.property?.buildingType),
        propertyStyle: normalizeString(req.body.property?.propertyStyle),
        beds: normalizeString(req.body.property?.beds),
        baths: normalizeString(req.body.property?.baths),
        size: normalizeString(req.body.property?.size),
        possession: normalizeString(req.body.property?.possession),
      },
    };

    const errors: Record<string, string> = {};
    if (!inquiry.fullName) errors.fullName = 'Full name is required';
    if (!inquiry.email) errors.email = 'Email is required';
    else if (!emailRegex.test(inquiry.email)) errors.email = 'Enter a valid email address';
    if (!inquiry.phone) errors.phone = 'Phone number is required';
    if (!inquiry.message) errors.message = 'Message is required';
    if (!inquiry.property.address) errors.property = 'Property address is required';

    if (Object.keys(errors).length) {
      return res.status(400).json({ message: 'Please complete the required fields.', errors });
    }

    const savedInquiry = await pool.query<{ inquiry_id: string }>(`
      INSERT INTO public.inventory_inquiries (
        full_name, email, phone, preferred_contact, timeline, home_type, message,
        property_id, property_address, property_community, property_model, property_list_price,
        property_building_type, property_style, property_beds, property_baths, property_size,
        property_possession
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, NULLIF($12, 0),
        $13, $14, $15, $16, $17, $18
      )
      RETURNING inquiry_id
    `, [
      inquiry.fullName, inquiry.email, inquiry.phone, inquiry.preferredContact,
      inquiry.timeline, inquiry.homeType, inquiry.message, inquiry.property.id || null,
      inquiry.property.address, inquiry.property.community || null, inquiry.property.model || null,
      inquiry.property.listPrice, inquiry.property.buildingType || null,
      inquiry.property.propertyStyle || null, inquiry.property.beds || null,
      inquiry.property.baths || null, inquiry.property.size || null,
      inquiry.property.possession || null,
    ]);
    const inquiryId = savedInquiry.rows[0].inquiry_id;
    await adminNotifications.enqueue('inquiry', `inquiry:${inquiryId}`, `Radar: new inquiry — ${inquiry.property.address}`, `From: ${inquiry.fullName}
Email: ${inquiry.email}
Phone: ${inquiry.phone}
Property: ${inquiry.property.address}
${inquiry.message}
Review it in Admin → Inquiries.`).catch(() => console.error('Unable to queue inquiry admin notification'));

    try {
      await sendInventoryInquiryEmails(inquiry);
      await pool.query(`
        UPDATE public.inventory_inquiries
        SET email_delivery_status = 'Sent', email_sent_at = now(), email_delivery_error = NULL
        WHERE inquiry_id = $1
      `, [inquiryId]);
    } catch (emailError) {
      const deliveryError = emailError instanceof Error ? emailError.message : 'Unknown email delivery error';
      await pool.query(`
        UPDATE public.inventory_inquiries
        SET email_delivery_status = 'Failed', email_delivery_error = $2
        WHERE inquiry_id = $1
      `, [inquiryId, deliveryError.slice(0, 2000)]);
      throw emailError;
    }

    return res.status(200).json({ message: 'Inquiry sent successfully', inquiryId });
  } catch (error) {
    console.error('Failed to send inventory inquiry', error);
    return res.status(500).json({ message: 'Unable to send inquiry right now. Please try again.' });
  }
});

export default router;

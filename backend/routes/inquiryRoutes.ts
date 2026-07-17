import { Router } from 'express';
import { sendInventoryInquiryEmails } from '../services/emailService.js';

const router = Router();

const normalizeString = (value: unknown) => String(value ?? '').trim();
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

    await sendInventoryInquiryEmails(inquiry);
    return res.status(200).json({ message: 'Inquiry sent successfully' });
  } catch (error) {
    console.error('Failed to send inventory inquiry', error);
    return res.status(500).json({ message: 'Unable to send inquiry right now. Please try again.' });
  }
});

export default router;

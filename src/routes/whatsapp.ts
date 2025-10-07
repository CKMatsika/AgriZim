import express from 'express';
import { handleWebhook } from '@/controllers/whatsappController';

const router = express.Router();

/**
 * WhatsApp routes for AGRIVI AI Engage
 */

/**
 * @route POST /api/v1/whatsapp/webhook
 * @desc Handle incoming WhatsApp webhooks
 * @access Public (webhook endpoint)
 */
router.post('/webhook', handleWebhook);

/**
 * @route GET /api/v1/whatsapp/webhook
 * @desc Verify WhatsApp webhook (for initial setup)
 * @access Public (webhook verification)
 */
router.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  // Check if a token and mode is in the query string of the request
  if (mode && token) {
    // Check the mode and token sent is correct
    if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
      // Respond with the challenge token from the request
      console.log('WEBHOOK_VERIFIED');
      res.status(200).send(challenge);
    } else {
      // Respond with '403 Forbidden' if verify tokens do not match
      res.sendStatus(403);
    }
  } else {
    res.sendStatus(400);
  }
});

/**
 * @route POST /api/v1/whatsapp/send
 * @desc Send WhatsApp message (for testing)
 * @access Private (admin only)
 */
router.post('/send', async (req, res) => {
  try {
    const { to, message } = req.body;

    if (!to || !message) {
      return res.status(400).json({
        success: false,
        error: 'Phone number and message are required'
      });
    }

    // Import whatsapp service here to avoid circular dependency
    const { whatsappService } = await import('@/services/whatsappService');

    const result = await whatsappService.sendTextMessage(to, message);

    res.status(200).json({
      success: true,
      message: 'Message sent successfully',
      data: result
    });
  } catch (error) {
    console.error('Failed to send WhatsApp message:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to send message'
    });
  }
});

export default router;

import { Request, Response } from 'express';
import { query } from '@/config/database';
import { whatsappService, WhatsAppWebhookPayload, WhatsAppMessage } from '@/services/whatsappService';
import { logger } from '@/utils/logger';

/**
 * WhatsApp controller for AGRIVI AI Engage
 */

/**
 * Handle incoming WhatsApp webhook
 */
export const handleWebhook = async (req: Request, res: Response): Promise<void> => {
  try {
    const body = req.body;

    // Verify webhook signature for security
    const signature = req.headers['x-hub-signature-256'] as string;
    if (signature) {
      const isValidSignature = whatsappService.verifyWebhook(
        JSON.stringify(body),
        signature.replace('sha256=', '')
      );

      if (!isValidSignature) {
        logger.warn('Invalid webhook signature received');
        res.status(401).json({ error: 'Invalid signature' });
        return;
      }
    }

    // Validate webhook payload
    if (!whatsappService.isValidWebhookPayload(body)) {
      logger.warn('Invalid webhook payload received');
      res.status(400).json({ error: 'Invalid payload' });
      return;
    }

    // Process messages
    const messages = whatsappService.processWebhook(body);

    for (const message of messages) {
      await processIncomingMessage(message);
    }

    // Return success response
    res.status(200).json({ status: 'ok' });

  } catch (error) {
    logger.error('Webhook processing failed:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Process individual incoming message
 */
const processIncomingMessage = async (message: WhatsAppMessage): Promise<void> => {
  try {
    const { from: phoneNumber, id: messageId, type, text, timestamp } = message;

    logger.info('Processing WhatsApp message:', {
      phoneNumber,
      messageId,
      type,
      hasText: !!text,
    });

    // Normalize phone number
    const normalizedPhone = normalizePhoneNumber(phoneNumber);

    // Find or create user
    let user = await findOrCreateUser(normalizedPhone);

    // Find or create conversation
    let conversation = await findOrCreateConversation(user.id, 'whatsapp');

    // Save message to database
    await saveMessage({
      conversation_id: conversation.id,
      user_id: user.id,
      direction: 'inbound',
      content: text?.body || `[${type}]`,
      message_type: type,
      metadata: message,
      created_at: new Date(parseInt(timestamp) * 1000),
    });

    // Process message based on type
    switch (type) {
      case 'text':
        await processTextMessage(user, conversation, text!.body, messageId);
        break;
      case 'image':
        await processImageMessage(user, conversation, message, messageId);
        break;
      case 'location':
        await processLocationMessage(user, conversation, message, messageId);
        break;
      default:
        await sendUnsupportedMessageType(user.id, messageId);
    }

    // Update conversation timestamp
    await query(
      'UPDATE conversations SET last_message_at = CURRENT_TIMESTAMP WHERE id = $1',
      [conversation.id]
    );

  } catch (error) {
    logger.error('Message processing failed:', { message, error });
  }
};

/**
 * Process text message
 */
const processTextMessage = async (
  user: any,
  conversation: any,
  text: string,
  messageId: string
): Promise<void> => {
  try {
    // Generate AI response (this will be implemented in the AI service)
    const aiResponse = await generateAIResponse(text, user, conversation);

    if (aiResponse) {
      // Send response back to WhatsApp
      await whatsappService.sendTextMessage(user.phone_number, aiResponse);

      // Save response message to database
      await saveMessage({
        conversation_id: conversation.id,
        user_id: user.id,
        direction: 'outbound',
        content: aiResponse,
        message_type: 'text',
        metadata: { original_message_id: messageId },
        created_at: new Date(),
      });

      // Mark original message as read
      await whatsappService.markAsRead(messageId).catch(error => {
        logger.warn('Failed to mark message as read:', error);
      });
    }

  } catch (error) {
    logger.error('Text message processing failed:', error);
  }
};

/**
 * Process image message (for pest/disease diagnosis)
 */
const processImageMessage = async (
  user: any,
  conversation: any,
  message: WhatsAppMessage,
  messageId: string
): Promise<void> => {
  try {
    // For now, send a placeholder response
    // In the future, this will integrate with image analysis API
    const response = `Thank you for sharing the image! 📷 Our agricultural experts will analyze this and get back to you soon. For now, you can describe what you're seeing in the image.`;

    await whatsappService.sendTextMessage(user.phone_number, response);

    // Save response message
    await saveMessage({
      conversation_id: conversation.id,
      user_id: user.id,
      direction: 'outbound',
      content: response,
      message_type: 'text',
      metadata: {
        original_message_id: messageId,
        image_info: message.image
      },
      created_at: new Date(),
    });

  } catch (error) {
    logger.error('Image message processing failed:', error);
  }
};

/**
 * Process location message
 */
const processLocationMessage = async (
  user: any,
  conversation: any,
  message: WhatsAppMessage,
  messageId: string
): Promise<void> => {
  try {
    if (!message.location) return;

    const { latitude, longitude, name, address } = message.location;

    // Update user location if not set
    if (!user.location_district) {
      await query(
        'UPDATE users SET location_district = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [name || address || 'Unknown Location', user.id]
      );
    }

    // Send location-based response
    const response = `Thanks for sharing your location! 📍 ${name || address || 'Your area'}. I can now provide you with location-specific agricultural advice for your region.`;

    await whatsappService.sendTextMessage(user.phone_number, response);

    // Save response message
    await saveMessage({
      conversation_id: conversation.id,
      user_id: user.id,
      direction: 'outbound',
      content: response,
      message_type: 'text',
      metadata: {
        original_message_id: messageId,
        location: message.location
      },
      created_at: new Date(),
    });

  } catch (error) {
    logger.error('Location message processing failed:', error);
  }
};

/**
 * Send unsupported message type response
 */
const sendUnsupportedMessageType = async (userPhone: string, messageId: string): Promise<void> => {
  const response = `Sorry, I can currently only process text messages, images, and location shares. Please send your question as text! 💬`;

  await whatsappService.sendTextMessage(userPhone, response);

  await whatsappService.markAsRead(messageId).catch(error => {
    logger.warn('Failed to mark unsupported message as read:', error);
  });
};

/**
 * Generate AI response (placeholder - will be implemented with actual AI service)
 */
const generateAIResponse = async (
  message: string,
  user: any,
  conversation: any
): Promise<string | null> => {
  try {
    // Simple rule-based responses for MVP
    const lowerMessage = message.toLowerCase();

    if (lowerMessage.includes('hello') || lowerMessage.includes('hi')) {
      return `Hello! 👋 Welcome to AGRIVI AI Engage for Zimbabwe! I'm your agricultural assistant. I can help you with crop advice, weather information, market prices, and more. What would you like to know?`;
    }

    if (lowerMessage.includes('weather')) {
      return `🌤️ I can help you check weather conditions for your area. Please share your location or tell me which district you're in (e.g., Harare, Bulawayo, Masvingo).`;
    }

    if (lowerMessage.includes('price') || lowerMessage.includes('market')) {
      return `📊 I can provide current market prices for maize, tobacco, cotton, and other crops. Which commodity and location are you interested in?`;
    }

    if (lowerMessage.includes('seed') || lowerMessage.includes('plant')) {
      return `🌱 I can recommend the best seed varieties for your region and crop. What are you planning to plant and in which district?`;
    }

    if (lowerMessage.includes('help')) {
      return `💡 Here's how I can help you:\n\n• 🌤️ Weather forecasts and alerts\n• 📊 Market prices for crops\n• 🌱 Seed and fertilizer recommendations\n• 🐛 Pest and disease identification\n• 💰 Financial and farming advice\n\nJust tell me what you need!`;
    }

    // Default response
    return `I understand you're asking about: "${message}". I'm still learning and will get better at understanding Zimbabwean agricultural questions. For now, you can ask me about weather, market prices, seeds, or pest problems!`;

  } catch (error) {
    logger.error('AI response generation failed:', error);
    return null;
  }
};

/**
 * Find or create user
 */
const findOrCreateUser = async (phoneNumber: string): Promise<any> => {
  // Try to find existing user
  let userResult = await query(
    'SELECT id, phone_number, language_preference, subscription_tier, location_district FROM users WHERE phone_number = $1',
    [phoneNumber]
  );

  if (userResult.rows.length > 0) {
    return userResult.rows[0];
  }

  // Create new user
  const newUserResult = await query(
    `INSERT INTO users (phone_number, language_preference, subscription_tier, created_at, updated_at)
     VALUES ($1, 'en', 'free', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     RETURNING id, phone_number, language_preference, subscription_tier, location_district`,
    [phoneNumber]
  );

  return newUserResult.rows[0];
};

/**
 * Find or create conversation
 */
const findOrCreateConversation = async (userId: string, channel: string): Promise<any> => {
  // Try to find active conversation
  let conversationResult = await query(
    'SELECT id, status, language FROM conversations WHERE user_id = $1 AND channel = $2 AND status = \'active\' ORDER BY last_message_at DESC LIMIT 1',
    [userId, channel]
  );

  if (conversationResult.rows.length > 0) {
    return conversationResult.rows[0];
  }

  // Create new conversation
  const newConversationResult = await query(
    `INSERT INTO conversations (user_id, channel, status, language, created_at, updated_at, last_message_at)
     VALUES ($1, $2, 'active', 'en', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     RETURNING id, status, language`,
    [userId, channel]
  );

  return newConversationResult.rows[0];
};

/**
 * Save message to database
 */
const saveMessage = async (messageData: {
  conversation_id: string;
  user_id: string;
  direction: 'inbound' | 'outbound';
  content: string;
  message_type: string;
  metadata?: any;
  created_at: Date;
}): Promise<void> => {
  await query(
    `INSERT INTO messages (conversation_id, user_id, direction, content, message_type, metadata, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      messageData.conversation_id,
      messageData.user_id,
      messageData.direction,
      messageData.content,
      messageData.message_type,
      messageData.metadata ? JSON.stringify(messageData.metadata) : null,
      messageData.created_at
    ]
  );
};

/**
 * Normalize phone number (placeholder - implement based on your needs)
 */
const normalizePhoneNumber = (phoneNumber: string): string => {
  // Remove all non-digit characters
  const digitsOnly = phoneNumber.replace(/\D/g, '');

  // Convert local format (07X) to international (+263)
  if (digitsOnly.startsWith('07') && digitsOnly.length === 10) {
    return `+263${digitsOnly.substring(1)}`;
  }

  // Add + if not present
  if (digitsOnly.startsWith('263') && digitsOnly.length === 11) {
    return `+${digitsOnly}`;
  }

  return phoneNumber; // Return as-is if already in correct format
};

/**
 * Send welcome message to new users
 */
export const sendWelcomeMessage = async (phoneNumber: string): Promise<void> => {
  try {
    const welcomeText = `🎉 Welcome to AGRIVI AI Engage!

I'm your intelligent agricultural assistant for Zimbabwe! 🌾

I can help you with:
• 🌤️ Weather forecasts and alerts
• 📊 Market prices for your crops
• 🌱 Seed and fertilizer recommendations
• 🐛 Pest and disease identification
• 💰 Financial advice for farmers

Just send me a message and I'll assist you!`;

    await whatsappService.sendTextMessage(phoneNumber, welcomeText);
  } catch (error) {
    logger.error('Failed to send welcome message:', error);
  }
};

/**
 * Send error message
 */
export const sendErrorMessage = async (phoneNumber: string, error: string): Promise<void> => {
  try {
    const errorText = `❌ Sorry, I encountered an error: ${error}. Please try again or contact support.`;
    await whatsappService.sendTextMessage(phoneNumber, errorText);
  } catch (sendError) {
    logger.error('Failed to send error message:', sendError);
  }
};

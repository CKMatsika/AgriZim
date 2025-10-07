import express from 'express';
import { authenticateToken } from '@/middleware/auth';

const router = express.Router();

/**
 * Conversation routes for AGRIVI AI Engage
 */

/**
 * @route GET /api/v1/conversations
 * @desc Get user conversations
 * @access Private
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = (req as any).user.user_id;

    // This would typically fetch from database
    res.status(200).json({
      success: true,
      conversations: [
        {
          id: 'conv_1',
          channel: 'whatsapp',
          status: 'active',
          last_message: 'Hello, I need help with maize farming',
          last_message_at: new Date().toISOString(),
          message_count: 5
        }
      ]
    });
  } catch (error) {
    console.error('Failed to get conversations:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get conversations'
    });
  }
});

/**
 * @route GET /api/v1/conversations/:id
 * @desc Get conversation by ID
 * @access Private
 */
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = (req as any).user.user_id;

    // This would typically fetch from database
    res.status(200).json({
      success: true,
      conversation: {
        id,
        user_id: userId,
        channel: 'whatsapp',
        status: 'active',
        messages: [
          {
            id: 'msg_1',
            direction: 'inbound',
            content: 'Hello, I need help with maize farming',
            message_type: 'text',
            created_at: new Date().toISOString()
          },
          {
            id: 'msg_2',
            direction: 'outbound',
            content: 'Hi! I\'d be happy to help you with maize farming in Zimbabwe. What specific information do you need?',
            message_type: 'text',
            created_at: new Date().toISOString()
          }
        ]
      }
    });
  } catch (error) {
    console.error('Failed to get conversation:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get conversation'
    });
  }
});

/**
 * @route POST /api/v1/conversations/:id/messages
 * @desc Send message to conversation
 * @access Private
 */
router.post('/:id/messages', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { content, message_type = 'text' } = req.body;
    const userId = (req as any).user.user_id;

    if (!content) {
      return res.status(400).json({
        success: false,
        error: 'Message content is required'
      });
    }

    // This would typically save to database and trigger AI processing
    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: {
        id: 'msg_' + Date.now(),
        conversation_id: id,
        user_id: userId,
        direction: 'outbound',
        content,
        message_type,
        created_at: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Failed to send message:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to send message'
    });
  }
});

export default router;

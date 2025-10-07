import express from 'express';
import { authenticateToken } from '@/middleware/auth';

const router = express.Router();

/**
 * User routes for AGRIVI AI Engage
 */

/**
 * @route GET /api/v1/users/profile
 * @desc Get current user profile
 * @access Private
 */
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const userId = (req as any).user.user_id;

    // This would typically fetch from database
    res.status(200).json({
      success: true,
      user: {
        id: userId,
        phone_number: (req as any).user.phone_number,
        subscription_tier: (req as any).user.subscription_tier,
        language_preference: 'en',
        location_district: null,
        farm_size: null,
        crops_grown: []
      }
    });
  } catch (error) {
    console.error('Failed to get user profile:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get user profile'
    });
  }
});

/**
 * @route PUT /api/v1/users/profile
 * @desc Update user profile
 * @access Private
 */
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const userId = (req as any).user.user_id;
    const { language_preference, location_district, farm_size, crops_grown } = req.body;

    // This would typically update the database
    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: userId,
        phone_number: (req as any).user.phone_number,
        subscription_tier: (req as any).user.subscription_tier,
        language_preference: language_preference || 'en',
        location_district: location_district || null,
        farm_size: farm_size || null,
        crops_grown: crops_grown || []
      }
    });
  } catch (error) {
    console.error('Failed to update user profile:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update profile'
    });
  }
});

export default router;

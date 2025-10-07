import express from 'express';
import {
  registerUser,
  loginUser,
  refreshToken,
  getCurrentUser,
  updateUserProfile,
  logoutUser
} from '@/controllers/authController';
import { authenticateToken } from '@/middleware/auth';

const router = express.Router();

/**
 * Authentication routes for AGRIVI AI Engage
 */

/**
 * @route POST /api/v1/auth/register
 * @desc Register new user (WhatsApp-based)
 * @access Public
 */
router.post('/register', registerUser);

/**
 * @route POST /api/v1/auth/login
 * @desc Login user (WhatsApp verification or admin login)
 * @access Public
 */
router.post('/login', loginUser);

/**
 * @route POST /api/v1/auth/refresh
 * @desc Refresh access token
 * @access Public
 */
router.post('/refresh', refreshToken);

/**
 * @route GET /api/v1/auth/me
 * @desc Get current user profile
 * @access Private
 */
router.get('/me', authenticateToken, getCurrentUser);

/**
 * @route PUT /api/v1/auth/profile
 * @desc Update user profile
 * @access Private
 */
router.put('/profile', authenticateToken, updateUserProfile);

/**
 * @route POST /api/v1/auth/logout
 * @desc Logout user (client-side token removal)
 * @access Private
 */
router.post('/logout', authenticateToken, logoutUser);

export default router;

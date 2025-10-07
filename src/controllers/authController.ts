import { Request, Response } from 'express';
import { query } from '@/config/database';
import {
  generateTokens,
  validatePhoneNumber,
  normalizePhoneNumber,
  hashPassword,
  verifyPassword
} from '@/utils/jwt';
import { logger } from '@/utils/logger';
import { AuthResponse, LoginCredentials, RegisterData, UserRole } from '@/types/auth';

/**
 * Authentication controller for AGRIVI AI Engage
 */

/**
 * Register new user (WhatsApp-based registration)
 */
export const registerUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone_number, language_preference = 'en', location_district }: RegisterData = req.body;

    // Validate phone number
    if (!validatePhoneNumber(phone_number)) {
      res.status(400).json({
        success: false,
        error: 'Invalid phone number format. Use Zimbabwe format: +263 XX XXX XXXX'
      } as AuthResponse);
      return;
    }

    const normalizedPhone = normalizePhoneNumber(phone_number);

    // Check if user already exists
    const existingUser = await query(
      'SELECT id FROM users WHERE phone_number = $1',
      [normalizedPhone]
    );

    if (existingUser.rows.length > 0) {
      res.status(409).json({
        success: false,
        error: 'User already exists with this phone number'
      } as AuthResponse);
      return;
    }

    // Create new user
    const newUser = await query(
      `INSERT INTO users (phone_number, language_preference, location_district, subscription_tier, created_at, updated_at)
       VALUES ($1, $2, $3, 'free', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING id, phone_number, language_preference, subscription_tier, location_district, created_at`,
      [normalizedPhone, language_preference, location_district]
    );

    const user = newUser.rows[0];

    // Generate tokens
    const tokens = generateTokens({
      id: user.id,
      phone_number: user.phone_number,
      subscription_tier: user.subscription_tier,
      role: 'user'
    });

    // Log registration event
    await query(
      `INSERT INTO analytics_events (event_type, user_id, metadata)
       VALUES ('user_registered', $1, $2)`,
      [user.id, JSON.stringify({ phone_number: normalizedPhone, language_preference, location_district })]
    );

    logger.info('User registered successfully:', { userId: user.id, phoneNumber: normalizedPhone });

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      user: {
        id: user.id,
        phone_number: user.phone_number,
        language_preference: user.language_preference,
        subscription_tier: user.subscription_tier,
        location_district: user.location_district
      },
      tokens
    } as AuthResponse);

  } catch (error) {
    logger.error('User registration failed:', error);
    res.status(500).json({
      success: false,
      error: 'Registration failed. Please try again.'
    } as AuthResponse);
  }
};

/**
 * Login user (WhatsApp verification or admin login)
 */
export const loginUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone_number, password }: LoginCredentials = req.body;

    // Validate phone number
    if (!validatePhoneNumber(phone_number)) {
      res.status(400).json({
        success: false,
        error: 'Invalid phone number format'
      } as AuthResponse);
      return;
    }

    const normalizedPhone = normalizePhoneNumber(phone_number);

    // Find user
    const userResult = await query(
      'SELECT id, phone_number, language_preference, subscription_tier, location_district FROM users WHERE phone_number = $1',
      [normalizedPhone]
    );

    if (userResult.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: 'User not found. Please register first.'
      } as AuthResponse);
      return;
    }

    const user = userResult.rows[0];

    let role: UserRole = 'user';

    // For WhatsApp users, no password is needed (verification via WhatsApp)
    // For admin users, verify password
    if (password) {
      // This would be for admin login - in a real app, you'd store admin credentials securely
      const adminPassword = process.env.ADMIN_PASSWORD || 'change_this_in_production';
      const isValidPassword = await verifyPassword(password, await hashPassword(adminPassword));

      if (!isValidPassword) {
        res.status(401).json({
          success: false,
          error: 'Invalid credentials'
        } as AuthResponse);
        return;
      }

      // Mark as admin user
      role = 'admin';
    }

    // Generate tokens
    const tokens = generateTokens({
      id: user.id,
      phone_number: user.phone_number,
      subscription_tier: user.subscription_tier,
      role
    });

    // Log login event
    await query(
      `INSERT INTO analytics_events (event_type, user_id, metadata)
       VALUES ('user_login', $1, $2)`,
      [user.id, JSON.stringify({ login_method: password ? 'password' : 'whatsapp', phone_number: normalizedPhone })]
    );

    logger.info('User logged in successfully:', { userId: user.id, phoneNumber: normalizedPhone });

    res.status(200).json({
      success: true,
      message: 'Login successful',
      user: {
        id: user.id,
        phone_number: user.phone_number,
        language_preference: user.language_preference,
        subscription_tier: user.subscription_tier,
        location_district: user.location_district
      },
      tokens
    } as AuthResponse);

  } catch (error) {
    logger.error('User login failed:', error);
    res.status(500).json({
      success: false,
      error: 'Login failed. Please try again.'
    } as AuthResponse);
  }
};

/**
 * Refresh access token
 */
export const refreshToken = async (req: Request, res: Response): Promise<void> => {
  try {
    const { refresh_token } = req.body;

    if (!refresh_token) {
      res.status(400).json({
        success: false,
        error: 'Refresh token is required'
      } as AuthResponse);
      return;
    }

    // Generate new tokens
    const tokens = await refreshAccessToken(refresh_token);

    res.status(200).json({
      success: true,
      message: 'Token refreshed successfully',
      tokens
    } as AuthResponse);

  } catch (error) {
    logger.error('Token refresh failed:', error);
    res.status(401).json({
      success: false,
      error: 'Invalid or expired refresh token'
    } as AuthResponse);
  }
};

/**
 * Get current user profile
 */
export const getCurrentUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user.user_id;

    const userResult = await query(
      `SELECT id, phone_number, language_preference, subscription_tier, location_district,
              farm_size, crops_grown, subscription_expires_at, created_at, updated_at
       FROM users WHERE id = $1`,
      [userId]
    );

    if (userResult.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: 'User not found'
      } as AuthResponse);
      return;
    }

    const user = userResult.rows[0];

    res.status(200).json({
      success: true,
      user: {
        id: user.id,
        phone_number: user.phone_number,
        language_preference: user.language_preference,
        subscription_tier: user.subscription_tier,
        location_district: user.location_district,
        farm_size: user.farm_size,
        crops_grown: user.crops_grown,
        subscription_expires_at: user.subscription_expires_at,
        created_at: user.created_at,
        updated_at: user.updated_at
      }
    } as AuthResponse);

  } catch (error) {
    logger.error('Get current user failed:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get user profile'
    } as AuthResponse);
  }
};

/**
 * Update user profile
 */
export const updateUserProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user.user_id;
    const { language_preference, location_district, farm_size, crops_grown } = req.body;

    // Build update query dynamically
    const updateFields: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (language_preference) {
      updateFields.push(`language_preference = $${paramCount}`);
      values.push(language_preference);
      paramCount++;
    }

    if (location_district !== undefined) {
      updateFields.push(`location_district = $${paramCount}`);
      values.push(location_district);
      paramCount++;
    }

    if (farm_size !== undefined) {
      updateFields.push(`farm_size = $${paramCount}`);
      values.push(farm_size);
      paramCount++;
    }

    if (crops_grown !== undefined) {
      updateFields.push(`crops_grown = $${paramCount}`);
      values.push(crops_grown);
      paramCount++;
    }

    if (updateFields.length === 0) {
      res.status(400).json({
        success: false,
        error: 'No fields to update'
      } as AuthResponse);
      return;
    }

    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(userId);

    const updateQuery = `
      UPDATE users
      SET ${updateFields.join(', ')}
      WHERE id = $${paramCount}
      RETURNING id, phone_number, language_preference, subscription_tier, location_district,
                farm_size, crops_grown, updated_at
    `;

    const result = await query(updateQuery, values);

    if (result.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: 'User not found'
      } as AuthResponse);
      return;
    }

    const user = result.rows[0];

    // Log profile update
    await query(
      `INSERT INTO analytics_events (event_type, user_id, metadata)
       VALUES ('profile_updated', $1, $2)`,
      [userId, JSON.stringify(req.body)]
    );

    logger.info('User profile updated:', { userId, updatedFields: Object.keys(req.body) });

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: user.id,
        phone_number: user.phone_number,
        language_preference: user.language_preference,
        subscription_tier: user.subscription_tier,
        location_district: user.location_district,
        farm_size: user.farm_size,
        crops_grown: user.crops_grown,
        updated_at: user.updated_at
      }
    } as AuthResponse);

  } catch (error) {
    logger.error('Update user profile failed:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update profile'
    } as AuthResponse);
  }
};

/**
 * Logout user (client-side token removal)
 */
export const logoutUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user.user_id;

    // Log logout event
    await query(
      `INSERT INTO analytics_events (event_type, user_id, metadata)
       VALUES ('user_logout', $1, $2)`,
      [userId, JSON.stringify({ timestamp: new Date().toISOString() })]
    );

    logger.info('User logged out:', { userId });

    res.status(200).json({
      success: true,
      message: 'Logged out successfully'
    } as AuthResponse);

  } catch (error) {
    logger.error('User logout failed:', error);
    res.status(500).json({
      success: false,
      error: 'Logout failed'
    } as AuthResponse);
  }
};

import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { config } from '@/config';
import { logger } from '@/utils/logger';
import { JWTPayload, UserRole } from '@/types/auth';

/**
 * JWT utility functions for AGRIVI AI Engage
 */

/**
 * Generate access token
 */
export const generateAccessToken = (payload: Omit<JWTPayload, 'iat' | 'exp'>): string => {
  try {
    return jwt.sign(payload, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn,
      issuer: 'agrivi-ai-engage',
      audience: 'agrivi-users',
    });
  } catch (error) {
    logger.error('Failed to generate access token:', error);
    throw new Error('Token generation failed');
  }
};

/**
 * Generate refresh token
 */
export const generateRefreshToken = (payload: Omit<JWTPayload, 'iat' | 'exp'>): string => {
  try {
    return jwt.sign(payload, config.jwt.refreshSecret, {
      expiresIn: config.jwt.refreshExpiresIn,
      issuer: 'agrivi-ai-engage',
      audience: 'agrivi-users',
    });
  } catch (error) {
    logger.error('Failed to generate refresh token:', error);
    throw new Error('Refresh token generation failed');
  }
};

/**
 * Verify access token
 */
export const verifyAccessToken = (token: string): JWTPayload => {
  try {
    return jwt.verify(token, config.jwt.secret, {
      issuer: 'agrivi-ai-engage',
      audience: 'agrivi-users',
    }) as JWTPayload;
  } catch (error) {
    logger.error('Failed to verify access token:', error);
    throw new Error('Invalid or expired token');
  }
};

/**
 * Verify refresh token
 */
export const verifyRefreshToken = (token: string): JWTPayload => {
  try {
    return jwt.verify(token, config.jwt.refreshSecret, {
      issuer: 'agrivi-ai-engage',
      audience: 'agrivi-users',
    }) as JWTPayload;
  } catch (error) {
    logger.error('Failed to verify refresh token:', error);
    throw new Error('Invalid or expired refresh token');
  }
};

/**
 * Hash password
 */
export const hashPassword = async (password: string): Promise<string> => {
  try {
    const saltRounds = 12;
    return await bcrypt.hash(password, saltRounds);
  } catch (error) {
    logger.error('Failed to hash password:', error);
    throw new Error('Password hashing failed');
  }
};

/**
 * Verify password
 */
export const verifyPassword = async (password: string, hash: string): Promise<boolean> => {
  try {
    return await bcrypt.compare(password, hash);
  } catch (error) {
    logger.error('Failed to verify password:', error);
    throw new Error('Password verification failed');
  }
};

/**
 * Generate tokens for user
 */
export const generateTokens = (user: {
  id: string;
  phone_number: string;
  subscription_tier: string;
  role?: UserRole;
}): { access_token: string; refresh_token: string } => {
  const payload = {
    user_id: user.id,
    phone_number: user.phone_number,
    subscription_tier: user.subscription_tier,
    role: user.role || 'user',
  };

  return {
    access_token: generateAccessToken(payload),
    refresh_token: generateRefreshToken(payload),
  };
};

/**
 * Refresh access token using refresh token
 */
export const refreshAccessToken = (refreshToken: string): { access_token: string; refresh_token: string } => {
  try {
    const decoded = verifyRefreshToken(refreshToken);

    const payload = {
      user_id: decoded.user_id,
      phone_number: decoded.phone_number,
      subscription_tier: decoded.subscription_tier,
      role: decoded.role,
    };

    return {
      access_token: generateAccessToken(payload),
      refresh_token: generateRefreshToken(payload),
    };
  } catch (error) {
    logger.error('Failed to refresh access token:', error);
    throw new Error('Token refresh failed');
  }
};

/**
 * Extract token from Authorization header
 */
export const extractTokenFromHeader = (authHeader: string | undefined): string | null => {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  return authHeader.substring(7); // Remove 'Bearer ' prefix
};

/**
 * Validate phone number format (Zimbabwe)
 */
export const validatePhoneNumber = (phoneNumber: string): boolean => {
  // Zimbabwe phone number formats:
  // +263 XX XXX XXXX
  // 263 XX XXX XXXX
  // 07X XXX XXXX (local format)

  const phoneRegex = /^(?:\+263|263|07)[0-9]{8,9}$/;
  return phoneRegex.test(phoneNumber);
};

/**
 * Normalize phone number to international format
 */
export const normalizePhoneNumber = (phoneNumber: string): string => {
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

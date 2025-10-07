import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, extractTokenFromHeader } from '@/utils/jwt';
import { query } from '@/config/database';
import { logger } from '@/utils/logger';
import { JWTPayload, UserRole } from '@/types/auth';

/**
 * Authentication middleware for AGRIVI AI Engage
 */

/**
 * Authenticate JWT token middleware
 */
export const authenticateToken = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token = extractTokenFromHeader(authHeader);

    if (!token) {
      res.status(401).json({
        success: false,
        error: 'Access token required'
      });
      return;
    }

    // Verify token
    const decoded = verifyAccessToken(token);

    // Check if user still exists
    const userResult = await query(
      'SELECT id, phone_number, subscription_tier FROM users WHERE id = $1',
      [decoded.user_id]
    );

    if (userResult.rows.length === 0) {
      res.status(401).json({
        success: false,
        error: 'User no longer exists'
      });
      return;
    }

    const user = userResult.rows[0];

    // Attach user info to request
    (req as any).user = {
      user_id: decoded.user_id,
      phone_number: decoded.phone_number,
      subscription_tier: decoded.subscription_tier,
      role: decoded.role,
    };

    next();
  } catch (error) {
    logger.error('Token authentication failed:', error);
    res.status(403).json({
      success: false,
      error: 'Invalid or expired token'
    });
  }
};

/**
 * Optional authentication middleware (doesn't fail if no token)
 */
export const optionalAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token = extractTokenFromHeader(authHeader);

    if (token) {
      const decoded = verifyAccessToken(token);

      // Check if user still exists
      const userResult = await query(
        'SELECT id, phone_number, subscription_tier FROM users WHERE id = $1',
        [decoded.user_id]
      );

      if (userResult.rows.length > 0) {
        const user = userResult.rows[0];
        (req as any).user = {
          user_id: decoded.user_id,
          phone_number: decoded.phone_number,
          subscription_tier: decoded.subscription_tier,
          role: decoded.role,
        };
      }
    }

    next();
  } catch (error) {
    // For optional auth, we don't fail on invalid tokens
    logger.debug('Optional authentication failed:', error);
    next();
  }
};

/**
 * Admin role authorization middleware
 */
export const requireAdmin = (req: Request, res: Response, next: NextFunction): void => {
  const user = (req as any).user;

  if (!user) {
    res.status(401).json({
      success: false,
      error: 'Authentication required'
    });
    return;
  }

  if (user.role !== 'admin') {
    res.status(403).json({
      success: false,
      error: 'Admin access required'
    });
    return;
  }

  next();
};

/**
 * Premium subscription authorization middleware
 */
export const requirePremium = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const user = (req as any).user;

  if (!user) {
    res.status(401).json({
      success: false,
      error: 'Authentication required'
    });
    return;
  }

  if (user.subscription_tier === 'free') {
    res.status(403).json({
      success: false,
      error: 'Premium subscription required'
    });
    return;
  }

  // Check if subscription is still active (for premium users)
  if (user.subscription_tier === 'premium') {
    const userResult = await query(
      'SELECT subscription_expires_at FROM users WHERE id = $1',
      [user.user_id]
    );

    if (userResult.rows.length > 0) {
      const expiresAt = userResult.rows[0].subscription_expires_at;

      if (expiresAt && new Date(expiresAt) < new Date()) {
        res.status(403).json({
          success: false,
          error: 'Premium subscription expired'
        });
        return;
      }
    }
  }

  next();
};

/**
 * Rate limiting for authenticated users
 */
import rateLimit from 'express-rate-limit';

export const authenticatedRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // limit each authenticated user to 200 requests per windowMs
  message: {
    success: false,
    error: 'Too many requests from this user, please try again later.',
  },
  keyGenerator: (req: Request) => {
    const user = (req as any).user;
    return user ? user.user_id : req.ip;
  },
  standardHeaders: true,
  legacyHeaders: false,
});

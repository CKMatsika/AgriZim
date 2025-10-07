/**
 * Premium Services & Subscription Management for AGRIVI AI Engage
 * Handles subscription tiers, payments, and premium features
 */

import { query } from '@/config/database';
import { logger } from '@/utils/logger';

export interface SubscriptionPlan {
  id: string;
  name: string;
  tier: 'free' | 'premium' | 'enterprise';
  price_usd: number;
  price_zwl: number;
  features: string[];
  message_limit: number;
  priority_support: boolean;
  advanced_analytics: boolean;
  custom_recommendations: boolean;
  api_access: boolean;
  multi_language: boolean;
}

export interface UserSubscription {
  user_id: string;
  plan_id: string;
  status: 'active' | 'cancelled' | 'expired' | 'pending';
  current_period_start: Date;
  current_period_end: Date;
  cancel_at_period_end: boolean;
  stripe_subscription_id?: string;
  paypal_subscription_id?: string;
  mobile_money_reference?: string;
  created_at: Date;
  updated_at: Date;
}

export interface PaymentTransaction {
  id: string;
  user_id: string;
  subscription_id?: string;
  amount: number;
  currency: 'USD' | 'ZWL';
  payment_method: 'stripe' | 'paypal' | 'ecocash' | 'telecash' | 'onemoney';
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  reference: string;
  description: string;
  metadata?: Record<string, any>;
  created_at: Date;
  completed_at?: Date;
}

export interface MobileMoneyPayment {
  phone_number: string;
  amount: number;
  currency: 'USD' | 'ZWL';
  description: string;
  reference: string;
}

class PremiumServicesService {
  private subscriptionPlans: Map<string, SubscriptionPlan> = new Map();

  constructor() {
    this.initializeSubscriptionPlans();
  }

  /**
   * Initialize subscription plans
   */
  private initializeSubscriptionPlans(): void {
    const plans: SubscriptionPlan[] = [
      {
        id: 'free',
        name: 'Free',
        tier: 'free',
        price_usd: 0,
        price_zwl: 0,
        features: [
          'Basic agricultural advice',
          'Weather information',
          'Market price alerts (3 per day)',
          'Community support',
        ],
        message_limit: 10,
        priority_support: false,
        advanced_analytics: false,
        custom_recommendations: false,
        api_access: false,
        multi_language: false,
      },
      {
        id: 'premium',
        name: 'Premium Farmer',
        tier: 'premium',
        price_usd: 5,
        price_zwl: 2000,
        features: [
          'Unlimited agricultural advice',
          'Advanced weather forecasts',
          'Real-time market prices',
          'Priority support',
          'Personalized recommendations',
          'Pest & disease diagnosis',
          'Financial planning tools',
          'Multi-language support',
        ],
        message_limit: -1, // Unlimited
        priority_support: true,
        advanced_analytics: false,
        custom_recommendations: true,
        api_access: false,
        multi_language: true,
      },
      {
        id: 'enterprise',
        name: 'AgriBusiness Pro',
        tier: 'enterprise',
        price_usd: 25,
        price_zwl: 10000,
        features: [
          'Everything in Premium',
          'Advanced analytics dashboard',
          'API access for integrations',
          'Custom AI model training',
          'Bulk farmer management',
          'Lead generation tools',
          'Market intelligence reports',
          'Dedicated account manager',
          'Custom branding options',
        ],
        message_limit: -1,
        priority_support: true,
        advanced_analytics: true,
        custom_recommendations: true,
        api_access: true,
        multi_language: true,
      },
    ];

    plans.forEach(plan => {
      this.subscriptionPlans.set(plan.id, plan);
    });
  }

  /**
   * Get all available subscription plans
   */
  getSubscriptionPlans(): SubscriptionPlan[] {
    return Array.from(this.subscriptionPlans.values());
  }

  /**
   * Get subscription plan by ID
   */
  getSubscriptionPlan(planId: string): SubscriptionPlan | null {
    return this.subscriptionPlans.get(planId) || null;
  }

  /**
   * Get user's current subscription
   */
  async getUserSubscription(userId: string): Promise<UserSubscription | null> {
    try {
      const result = await query(
        `SELECT us.*, sp.name as plan_name, sp.tier
         FROM user_subscriptions us
         JOIN subscription_plans sp ON us.plan_id = sp.id
         WHERE us.user_id = $1 AND us.status = 'active'
         ORDER BY us.current_period_end DESC
         LIMIT 1`,
        [userId]
      );

      if (result.rows.length > 0) {
        return result.rows[0] as UserSubscription;
      }

      return null;
    } catch (error) {
      logger.error('Failed to get user subscription:', error);
      return null;
    }
  }

  /**
   * Check if user has access to premium features
   */
  async checkPremiumAccess(userId: string, feature?: string): Promise<boolean> {
    try {
      const subscription = await this.getUserSubscription(userId);

      if (!subscription) {
        return false; // No subscription = free tier
      }

      const plan = this.getSubscriptionPlan(subscription.plan_id);
      if (!plan) {
        return false;
      }

      // Check if subscription is still active
      if (new Date(subscription.current_period_end) < new Date()) {
        return false; // Subscription expired
      }

      // Check specific feature access
      if (feature) {
        switch (feature) {
          case 'priority_support':
            return plan.priority_support;
          case 'advanced_analytics':
            return plan.advanced_analytics;
          case 'custom_recommendations':
            return plan.custom_recommendations;
          case 'api_access':
            return plan.api_access;
          case 'multi_language':
            return plan.multi_language;
          default:
            return true; // Premium plan has access to all features
        }
      }

      return plan.tier !== 'free';
    } catch (error) {
      logger.error('Failed to check premium access:', error);
      return false;
    }
  }

  /**
   * Create new subscription for user
   */
  async createSubscription(
    userId: string,
    planId: string,
    paymentMethod: string,
    paymentReference: string
  ): Promise<{ success: boolean; subscription?: UserSubscription; error?: string }> {
    try {
      const plan = this.getSubscriptionPlan(planId);
      if (!plan) {
        return { success: false, error: 'Invalid subscription plan' };
      }

      // Check if user already has active subscription
      const existingSubscription = await this.getUserSubscription(userId);
      if (existingSubscription && existingSubscription.status === 'active') {
        return { success: false, error: 'User already has active subscription' };
      }

      // Calculate subscription period (monthly)
      const startDate = new Date();
      const endDate = new Date();
      endDate.setMonth(endDate.getMonth() + 1);

      // Create subscription record
      const subscriptionResult = await query(
        `INSERT INTO user_subscriptions
         (user_id, plan_id, status, current_period_start, current_period_end, created_at, updated_at)
         VALUES ($1, $2, 'active', $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
         RETURNING *`,
        [userId, planId, startDate, endDate]
      );

      const subscription = subscriptionResult.rows[0];

      // Record payment transaction
      await query(
        `INSERT INTO payment_transactions
         (user_id, subscription_id, amount, currency, payment_method, status, reference, description, created_at)
         VALUES ($1, $2, $3, $4, $5, 'completed', $6, $7, CURRENT_TIMESTAMP)`,
        [
          userId,
          subscription.id,
          plan.price_usd,
          'USD',
          paymentMethod,
          paymentReference,
          `Subscription to ${plan.name} plan`,
        ]
      );

      // Update user subscription tier
      await query(
        'UPDATE users SET subscription_tier = $1, subscription_expires_at = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
        [plan.tier, endDate, userId]
      );

      logger.info('Subscription created successfully:', { userId, planId, paymentReference });

      return { success: true, subscription };
    } catch (error) {
      logger.error('Failed to create subscription:', error);
      return { success: false, error: 'Failed to create subscription' };
    }
  }

  /**
   * Process mobile money payment (EcoCash, TeleCash, OneMoney)
   */
  async processMobileMoneyPayment(paymentData: MobileMoneyPayment): Promise<{
    success: boolean;
    transaction_id?: string;
    error?: string;
  }> {
    try {
      // Generate unique transaction ID
      const transactionId = `MM_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Here you would integrate with actual mobile money APIs
      // For now, simulate successful payment
      const mockPaymentSuccess = Math.random() > 0.1; // 90% success rate

      if (mockPaymentSuccess) {
        // Record successful payment
        await query(
          `INSERT INTO payment_transactions
           (id, amount, currency, payment_method, status, reference, description, metadata, created_at, completed_at)
           VALUES ($1, $2, $3, $4, 'completed', $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            transactionId,
            paymentData.amount,
            paymentData.currency,
            this.detectMobileMoneyProvider(paymentData.phone_number),
            `MOBILE_MONEY_${paymentData.reference}`,
            `Mobile money payment: ${paymentData.description}`,
            JSON.stringify({ phone_number: paymentData.phone_number }),
          ]
        );

        return { success: true, transaction_id: transactionId };
      } else {
        // Record failed payment
        await query(
          `INSERT INTO payment_transactions
           (id, amount, currency, payment_method, status, reference, description, metadata, created_at)
           VALUES ($1, $2, $3, $4, 'failed', $5, $6, $7, CURRENT_TIMESTAMP)`,
          [
            transactionId,
            paymentData.amount,
            paymentData.currency,
            this.detectMobileMoneyProvider(paymentData.phone_number),
            `MOBILE_MONEY_${paymentData.reference}`,
            `Failed mobile money payment: ${paymentData.description}`,
            JSON.stringify({ phone_number: paymentData.phone_number }),
          ]
        );

        return { success: false, error: 'Payment failed. Please try again.' };
      }
    } catch (error) {
      logger.error('Mobile money payment processing failed:', error);
      return { success: false, error: 'Payment processing failed' };
    }
  }

  /**
   * Cancel user subscription
   */
  async cancelSubscription(userId: string, cancelAtPeriodEnd: boolean = true): Promise<{
    success: boolean;
    error?: string;
  }> {
    try {
      const subscription = await this.getUserSubscription(userId);
      if (!subscription) {
        return { success: false, error: 'No active subscription found' };
      }

      if (cancelAtPeriodEnd) {
        // Cancel at end of current period
        await query(
          'UPDATE user_subscriptions SET cancel_at_period_end = true, updated_at = CURRENT_TIMESTAMP WHERE user_id = $1',
          [userId]
        );
      } else {
        // Cancel immediately
        await query(
          'UPDATE user_subscriptions SET status = \'cancelled\', updated_at = CURRENT_TIMESTAMP WHERE user_id = $1',
          [userId]
        );

        // Downgrade user to free tier
        await query(
          'UPDATE users SET subscription_tier = \'free\', subscription_expires_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = $1',
          [userId]
        );
      }

      logger.info('Subscription cancelled:', { userId, cancelAtPeriodEnd });

      return { success: true };
    } catch (error) {
      logger.error('Failed to cancel subscription:', error);
      return { success: false, error: 'Failed to cancel subscription' };
    }
  }

  /**
   * Get user's payment history
   */
  async getPaymentHistory(userId: string, limit: number = 10): Promise<PaymentTransaction[]> {
    try {
      const result = await query(
        `SELECT pt.*, sp.name as plan_name
         FROM payment_transactions pt
         LEFT JOIN user_subscriptions us ON pt.subscription_id = us.id
         LEFT JOIN subscription_plans sp ON us.plan_id = sp.id
         WHERE pt.user_id = $1
         ORDER BY pt.created_at DESC
         LIMIT $2`,
        [userId, limit]
      );

      return result.rows as PaymentTransaction[];
    } catch (error) {
      logger.error('Failed to get payment history:', error);
      return [];
    }
  }

  /**
   * Check daily message limit for user
   */
  async checkMessageLimit(userId: string): Promise<{
    can_send: boolean;
    messages_used: number;
    messages_limit: number;
    reset_date: Date;
  }> {
    try {
      const subscription = await this.getUserSubscription(userId);
      const plan = subscription ? this.getSubscriptionPlan(subscription.plan_id) : this.getSubscriptionPlan('free');

      if (!plan) {
        return { can_send: false, messages_used: 0, messages_limit: 0, reset_date: new Date() };
      }

      // Get today's message count
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const result = await query(
        'SELECT COUNT(*) as count FROM messages WHERE user_id = $1 AND created_at >= $2',
        [userId, today]
      );

      const messagesUsed = parseInt(result.rows[0].count);

      // Check if unlimited
      if (plan.message_limit === -1) {
        return {
          can_send: true,
          messages_used: messagesUsed,
          messages_limit: -1,
          reset_date: new Date(today.getTime() + 24 * 60 * 60 * 1000),
        };
      }

      const canSend = messagesUsed < plan.message_limit;

      return {
        can_send: canSend,
        messages_used: messagesUsed,
        messages_limit: plan.message_limit,
        reset_date: new Date(today.getTime() + 24 * 60 * 60 * 1000),
      };
    } catch (error) {
      logger.error('Failed to check message limit:', error);
      return { can_send: false, messages_used: 0, messages_limit: 0, reset_date: new Date() };
    }
  }

  /**
   * Upgrade user subscription
   */
  async upgradeSubscription(
    userId: string,
    newPlanId: string,
    paymentMethod: string,
    paymentReference: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const currentSubscription = await this.getUserSubscription(userId);
      const newPlan = this.getSubscriptionPlan(newPlanId);

      if (!newPlan) {
        return { success: false, error: 'Invalid subscription plan' };
      }

      if (currentSubscription && currentSubscription.plan_id === newPlanId) {
        return { success: false, error: 'User already on this plan' };
      }

      // Cancel current subscription
      if (currentSubscription) {
        await query(
          'UPDATE user_subscriptions SET status = \'cancelled\', updated_at = CURRENT_TIMESTAMP WHERE user_id = $1',
          [userId]
        );
      }

      // Create new subscription
      const createResult = await this.createSubscription(userId, newPlanId, paymentMethod, paymentReference);

      if (createResult.success) {
        logger.info('Subscription upgraded successfully:', { userId, from: currentSubscription?.plan_id, to: newPlanId });
      }

      return createResult;
    } catch (error) {
      logger.error('Failed to upgrade subscription:', error);
      return { success: false, error: 'Failed to upgrade subscription' };
    }
  }

  /**
   * Get subscription analytics for admin
   */
  async getSubscriptionAnalytics(): Promise<{
    total_subscribers: number;
    plan_distribution: { [key: string]: number };
    monthly_revenue: number;
    churn_rate: number;
    average_subscription_length: number;
  }> {
    try {
      // Total subscribers
      const totalResult = await query(
        'SELECT COUNT(*) as count FROM user_subscriptions WHERE status = \'active\''
      );
      const totalSubscribers = parseInt(totalResult.rows[0].count);

      // Plan distribution
      const planResult = await query(
        `SELECT sp.tier, COUNT(*) as count
         FROM user_subscriptions us
         JOIN subscription_plans sp ON us.plan_id = sp.id
         WHERE us.status = 'active'
         GROUP BY sp.tier`
      );

      const planDistribution: { [key: string]: number } = {};
      planResult.rows.forEach((row: any) => {
        planDistribution[row.tier] = parseInt(row.count);
      });

      // Monthly revenue (simplified calculation)
      const revenueResult = await query(
        `SELECT SUM(sp.price_usd) as total
         FROM payment_transactions pt
         JOIN subscription_plans sp ON pt.subscription_id IS NOT NULL
         WHERE pt.status = 'completed'
         AND pt.created_at >= DATE_TRUNC('month', CURRENT_DATE)`
      );

      const monthlyRevenue = parseFloat(revenueResult.rows[0].total || '0');

      // Simplified churn rate (last 30 days)
      const churnResult = await query(
        `SELECT COUNT(*) as count
         FROM user_subscriptions
         WHERE status = 'cancelled'
         AND updated_at >= CURRENT_DATE - INTERVAL '30 days'`
      );

      const churned = parseInt(churnResult.rows[0].count);
      const churnRate = totalSubscribers > 0 ? (churned / totalSubscribers) * 100 : 0;

      // Average subscription length (simplified)
      const avgLengthResult = await query(
        `SELECT AVG(EXTRACT(EPOCH FROM (current_period_end - current_period_start))/86400) as avg_days
         FROM user_subscriptions
         WHERE status = 'active'`
      );

      const averageSubscriptionLength = parseFloat(avgLengthResult.rows[0].avg_days || '30');

      return {
        total_subscribers: totalSubscribers,
        plan_distribution: planDistribution,
        monthly_revenue: monthlyRevenue,
        churn_rate: churnRate,
        average_subscription_length: averageSubscriptionLength,
      };
    } catch (error) {
      logger.error('Failed to get subscription analytics:', error);
      return {
        total_subscribers: 0,
        plan_distribution: {},
        monthly_revenue: 0,
        churn_rate: 0,
        average_subscription_length: 0,
      };
    }
  }

  /**
   * Detect mobile money provider from phone number
   */
  private detectMobileMoneyProvider(phoneNumber: string): string {
    // Zimbabwe mobile money providers
    if (phoneNumber.startsWith('+26377') || phoneNumber.startsWith('+26378')) {
      return 'ecocash'; // Econet
    } else if (phoneNumber.startsWith('+26373')) {
      return 'telecash'; // Telecel
    } else if (phoneNumber.startsWith('+26371') || phoneNumber.startsWith('+26372')) {
      return 'onemoney'; // NetOne
    }

    return 'unknown';
  }

  /**
   * Process subscription renewal (called by cron job)
   */
  async processSubscriptionRenewals(): Promise<{
    renewed: number;
    failed: number;
    errors: string[];
  }> {
    try {
      const result = await query(
        `SELECT us.*, sp.price_usd, sp.name
         FROM user_subscriptions us
         JOIN subscription_plans sp ON us.plan_id = sp.id
         WHERE us.status = 'active'
         AND us.current_period_end <= CURRENT_DATE + INTERVAL '3 days'
         AND us.cancel_at_period_end = false`
      );

      const subscriptions = result.rows;
      const errors: string[] = [];
      let renewed = 0;
      let failed = 0;

      for (const subscription of subscriptions) {
        try {
          // Extend subscription by one month
          const newEndDate = new Date(subscription.current_period_end);
          newEndDate.setMonth(newEndDate.getMonth() + 1);

          await query(
            `UPDATE user_subscriptions
             SET current_period_end = $1, updated_at = CURRENT_TIMESTAMP
             WHERE id = $2`,
            [newEndDate, subscription.id]
          );

          // Update user subscription expiry
          await query(
            'UPDATE users SET subscription_expires_at = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
            [newEndDate, subscription.user_id]
          );

          renewed++;
        } catch (error) {
          logger.error(`Failed to renew subscription ${subscription.id}:`, error);
          errors.push(`Subscription ${subscription.id}: ${error}`);
          failed++;
        }
      }

      logger.info(`Subscription renewal completed: ${renewed} renewed, ${failed} failed`);

      return { renewed, failed, errors };
    } catch (error) {
      logger.error('Subscription renewal process failed:', error);
      return { renewed: 0, failed: 0, errors: ['Process failed'] };
    }
  }
}

// Export singleton instance
export const premiumServicesService = new PremiumServicesService();
export default PremiumServicesService;

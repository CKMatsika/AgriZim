/**
 * Performance Monitoring Service for AGRIVI AI Engage
 * Comprehensive monitoring, logging, and performance optimization
 */

import { logger } from '@/utils/logger';

export interface PerformanceMetrics {
  timestamp: Date;
  response_time: number;
  memory_usage: number;
  cpu_usage: number;
  database_connections: number;
  redis_connections: number;
  api_calls_total: number;
  api_calls_failed: number;
  messages_processed: number;
  active_users: number;
  error_rate: number;
}

export interface SystemHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  uptime: number;
  version: string;
  database: {
    status: 'connected' | 'disconnected' | 'error';
    connection_count: number;
    query_time_avg: number;
  };
  redis: {
    status: 'connected' | 'disconnected' | 'error';
    memory_used: number;
    hit_rate: number;
  };
  external_apis: {
    ama: boolean;
    msd: boolean;
    gmb: boolean;
    seedco: boolean;
    complex_holdings: boolean;
  };
  services: {
    whatsapp: boolean;
    ai_engine: boolean;
    analytics: boolean;
    premium: boolean;
  };
}

export interface AlertRule {
  id: string;
  name: string;
  condition: {
    metric: string;
    operator: '>' | '<' | '=' | '>=' | '<=';
    threshold: number;
    duration_minutes: number;
  };
  severity: 'low' | 'medium' | 'high' | 'critical';
  enabled: boolean;
  notification_channels: string[];
}

export interface AlertNotification {
  id: string;
  rule_id: string;
  triggered_at: Date;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  resolved: boolean;
  resolved_at?: Date;
}

class PerformanceMonitoringService {
  private metrics: PerformanceMetrics[] = [];
  private alertRules: AlertRule[] = [];
  private activeAlerts: Map<string, AlertNotification> = new Map();
  private monitoringInterval?: NodeJS.Timeout;
  private healthCheckInterval?: NodeJS.Timeout;

  constructor() {
    this.initializeAlertRules();
    this.startMonitoring();
    this.startHealthChecks();
  }

  /**
   * Initialize default alert rules
   */
  private initializeAlertRules(): void {
    this.alertRules = [
      {
        id: 'high_error_rate',
        name: 'High Error Rate',
        condition: {
          metric: 'error_rate',
          operator: '>',
          threshold: 0.05, // 5%
          duration_minutes: 5,
        },
        severity: 'high',
        enabled: true,
        notification_channels: ['email', 'slack'],
      },
      {
        id: 'slow_response_time',
        name: 'Slow Response Time',
        condition: {
          metric: 'response_time',
          operator: '>',
          threshold: 2000, // 2 seconds
          duration_minutes: 3,
        },
        severity: 'medium',
        enabled: true,
        notification_channels: ['email', 'slack'],
      },
      {
        id: 'high_memory_usage',
        name: 'High Memory Usage',
        condition: {
          metric: 'memory_usage',
          operator: '>',
          threshold: 0.8, // 80%
          duration_minutes: 2,
        },
        severity: 'high',
        enabled: true,
        notification_channels: ['email', 'slack'],
      },
      {
        id: 'database_connection_pool',
        name: 'Database Connection Pool Exhausted',
        condition: {
          metric: 'database_connections',
          operator: '>=',
          threshold: 20,
          duration_minutes: 1,
        },
        severity: 'critical',
        enabled: true,
        notification_channels: ['email', 'slack', 'sms'],
      },
      {
        id: 'api_failures',
        name: 'External API Failures',
        condition: {
          metric: 'api_calls_failed',
          operator: '>',
          threshold: 10,
          duration_minutes: 5,
        },
        severity: 'medium',
        enabled: true,
        notification_channels: ['email', 'slack'],
      },
    ];
  }

  /**
   * Start performance monitoring
   */
  private startMonitoring(): void {
    this.monitoringInterval = setInterval(() => {
      this.collectMetrics();
      this.checkAlertRules();
    }, 60000); // Every minute
  }

  /**
   * Start health checks
   */
  private startHealthChecks(): void {
    this.healthCheckInterval = setInterval(() => {
      this.performHealthCheck();
    }, 30000); // Every 30 seconds
  }

  /**
   * Collect performance metrics
   */
  private async collectMetrics(): Promise<void> {
    try {
      const metrics: PerformanceMetrics = {
        timestamp: new Date(),
        response_time: await this.getAverageResponseTime(),
        memory_usage: this.getMemoryUsage(),
        cpu_usage: this.getCPUUsage(),
        database_connections: await this.getDatabaseConnectionCount(),
        redis_connections: await this.getRedisConnectionCount(),
        api_calls_total: await this.getTotalAPICalls(),
        api_calls_failed: await this.getFailedAPICalls(),
        messages_processed: await this.getMessagesProcessed(),
        active_users: await this.getActiveUsers(),
        error_rate: await this.getErrorRate(),
      };

      this.metrics.push(metrics);

      // Keep only last 24 hours of metrics
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      this.metrics = this.metrics.filter(m => m.timestamp > twentyFourHoursAgo);

      // Store metrics in database for historical analysis
      await this.storeMetrics(metrics);
    } catch (error) {
      logger.error('Failed to collect metrics:', error);
    }
  }

  /**
   * Perform comprehensive health check
   */
  async performHealthCheck(): Promise<SystemHealth> {
    try {
      const health: SystemHealth = {
        status: 'healthy',
        uptime: process.uptime(),
        version: process.env.npm_package_version || '1.0.0',
        database: await this.checkDatabaseHealth(),
        redis: await this.checkRedisHealth(),
        external_apis: await this.checkExternalAPIsHealth(),
        services: await this.checkServicesHealth(),
      };

      // Determine overall status
      if (health.database.status === 'error' || health.redis.status === 'error') {
        health.status = 'unhealthy';
      } else if (
        health.external_apis.ama === false ||
        health.external_apis.msd === false ||
        Object.values(health.services).some(service => service === false)
      ) {
        health.status = 'degraded';
      }

      // Store health status
      await this.storeHealthStatus(health);

      return health;
    } catch (error) {
      logger.error('Health check failed:', error);
      return {
        status: 'unhealthy',
        uptime: process.uptime(),
        version: process.env.npm_package_version || '1.0.0',
        database: { status: 'error', connection_count: 0, query_time_avg: 0 },
        redis: { status: 'error', memory_used: 0, hit_rate: 0 },
        external_apis: { ama: false, msd: false, gmb: false, seedco: false, complex_holdings: false },
        services: { whatsapp: false, ai_engine: false, analytics: false, premium: false },
      };
    }
  }

  /**
   * Check database health
   */
  private async checkDatabaseHealth(): Promise<SystemHealth['database']> {
    try {
      const startTime = Date.now();
      const query = await import('@/config/database');
      await query.query('SELECT 1');
      const queryTime = Date.now() - startTime;

      // Get connection count (simplified)
      const connectionResult = await query.query('SELECT COUNT(*) as count FROM pg_stat_activity WHERE datname = current_database()');
      const connectionCount = parseInt(connectionResult.rows[0].count) || 0;

      return {
        status: 'connected',
        connection_count: connectionCount,
        query_time_avg: queryTime,
      };
    } catch (error) {
      logger.error('Database health check failed:', error);
      return {
        status: 'error',
        connection_count: 0,
        query_time_avg: 0,
      };
    }
  }

  /**
   * Check Redis health
   */
  private async checkRedisHealth(): Promise<SystemHealth['redis']> {
    try {
      // In production, you'd check actual Redis connection
      return {
        status: 'connected',
        memory_used: 0, // Would get from Redis INFO
        hit_rate: 0.95, // Would calculate from Redis stats
      };
    } catch (error) {
      logger.error('Redis health check failed:', error);
      return {
        status: 'error',
        memory_used: 0,
        hit_rate: 0,
      };
    }
  }

  /**
   * Check external APIs health
   */
  private async checkExternalAPIsHealth(): Promise<SystemHealth['external_apis']> {
    try {
      const externalAPIIntegrationService = await import('@/services/externalAPIIntegrationService');
      const health = await externalAPIIntegrationService.externalAPIIntegrationService.checkAPIHealth();

      return {
        ama: health.ama,
        msd: health.msd,
        gmb: health.gmb,
        seedco: true, // Would check partner APIs
        complex_holdings: true,
      };
    } catch (error) {
      logger.error('External APIs health check failed:', error);
      return {
        ama: false,
        msd: false,
        gmb: false,
        seedco: false,
        complex_holdings: false,
      };
    }
  }

  /**
   * Check internal services health
   */
  private async checkServicesHealth(): Promise<SystemHealth['services']> {
    return {
      whatsapp: true, // Would check WhatsApp service
      ai_engine: true, // Would check AI service
      analytics: true, // Would check analytics service
      premium: true, // Would check premium services
    };
  }

  /**
   * Check alert rules and trigger notifications
   */
  private async checkAlertRules(): Promise<void> {
    try {
      for (const rule of this.alertRules) {
        if (!rule.enabled) continue;

        const latestMetrics = this.metrics.slice(-rule.condition.duration_minutes);
        if (latestMetrics.length < rule.condition.duration_minutes) continue;

        const shouldTrigger = this.evaluateAlertCondition(rule, latestMetrics);

        if (shouldTrigger) {
          await this.triggerAlert(rule, latestMetrics);
        } else {
          // Check if alert should be resolved
          const activeAlert = this.activeAlerts.get(rule.id);
          if (activeAlert && !activeAlert.resolved) {
            await this.resolveAlert(rule.id);
          }
        }
      }
    } catch (error) {
      logger.error('Alert rule checking failed:', error);
    }
  }

  /**
   * Evaluate if alert condition is met
   */
  private evaluateAlertCondition(rule: AlertRule, metrics: PerformanceMetrics[]): boolean {
    const values = metrics.map(m => this.getMetricValue(m, rule.condition.metric));

    switch (rule.condition.operator) {
      case '>':
        return values.every(v => v > rule.condition.threshold);
      case '<':
        return values.every(v => v < rule.condition.threshold);
      case '>=':
        return values.every(v => v >= rule.condition.threshold);
      case '<=':
        return values.every(v => v <= rule.condition.threshold);
      case '=':
        return values.every(v => Math.abs(v - rule.condition.threshold) < 0.01);
      default:
        return false;
    }
  }

  /**
   * Get metric value by name
   */
  private getMetricValue(metrics: PerformanceMetrics, metricName: string): number {
    switch (metricName) {
      case 'response_time':
        return metrics.response_time;
      case 'memory_usage':
        return metrics.memory_usage;
      case 'cpu_usage':
        return metrics.cpu_usage;
      case 'database_connections':
        return metrics.database_connections;
      case 'redis_connections':
        return metrics.redis_connections;
      case 'api_calls_total':
        return metrics.api_calls_total;
      case 'api_calls_failed':
        return metrics.api_calls_failed;
      case 'messages_processed':
        return metrics.messages_processed;
      case 'active_users':
        return metrics.active_users;
      case 'error_rate':
        return metrics.error_rate;
      default:
        return 0;
    }
  }

  /**
   * Trigger alert notification
   */
  private async triggerAlert(rule: AlertRule, metrics: PerformanceMetrics[]): Promise<void> {
    try {
      const alert: AlertNotification = {
        id: `${rule.id}_${Date.now()}`,
        rule_id: rule.id,
        triggered_at: new Date(),
        severity: rule.severity,
        message: `${rule.name} alert triggered: ${rule.condition.metric} ${rule.condition.operator} ${rule.condition.threshold}`,
        resolved: false,
      };

      this.activeAlerts.set(rule.id, alert);

      // Send notifications to configured channels
      await this.sendAlertNotifications(alert, rule);

      logger.warn('Alert triggered:', alert);
    } catch (error) {
      logger.error('Failed to trigger alert:', error);
    }
  }

  /**
   * Send alert notifications
   */
  private async sendAlertNotifications(alert: AlertNotification, rule: AlertRule): Promise<void> {
    for (const channel of rule.notification_channels) {
      try {
        switch (channel) {
          case 'email':
            await this.sendEmailAlert(alert);
            break;
          case 'slack':
            await this.sendSlackAlert(alert);
            break;
          case 'sms':
            await this.sendSMSAlert(alert);
            break;
        }
      } catch (error) {
        logger.error(`Failed to send ${channel} alert:`, error);
      }
    }
  }

  /**
   * Resolve active alert
   */
  private async resolveAlert(ruleId: string): Promise<void> {
    try {
      const alert = this.activeAlerts.get(ruleId);
      if (alert) {
        alert.resolved = true;
        alert.resolved_at = new Date();

        // Send resolution notifications
        await this.sendAlertNotifications(alert, this.alertRules.find(r => r.id === ruleId)!);

        logger.info('Alert resolved:', alert);
      }
    } catch (error) {
      logger.error('Failed to resolve alert:', error);
    }
  }

  /**
   * Get system performance metrics
   */
  async getPerformanceMetrics(hours: number = 24): Promise<PerformanceMetrics[]> {
    const cutoffTime = new Date(Date.now() - hours * 60 * 60 * 1000);
    return this.metrics.filter(m => m.timestamp > cutoffTime);
  }

  /**
   * Get system health status
   */
  async getSystemHealth(): Promise<SystemHealth> {
    return this.performHealthCheck();
  }

  /**
   * Get active alerts
   */
  async getActiveAlerts(): Promise<AlertNotification[]> {
    return Array.from(this.activeAlerts.values()).filter(alert => !alert.resolved);
  }

  /**
   * Get performance dashboard data
   */
  async getPerformanceDashboard(): Promise<{
    health: SystemHealth;
    metrics: PerformanceMetrics[];
    alerts: AlertNotification[];
    charts: {
      response_time: Array<{ timestamp: Date; value: number }>;
      error_rate: Array<{ timestamp: Date; value: number }>;
      active_users: Array<{ timestamp: Date; value: number }>;
      memory_usage: Array<{ timestamp: Date; value: number }>;
    };
  }> {
    const health = await this.getSystemHealth();
    const metrics = await this.getPerformanceMetrics(24);
    const alerts = await this.getActiveAlerts();

    // Prepare chart data
    const charts = {
      response_time: metrics.map(m => ({ timestamp: m.timestamp, value: m.response_time })),
      error_rate: metrics.map(m => ({ timestamp: m.timestamp, value: m.error_rate })),
      active_users: metrics.map(m => ({ timestamp: m.timestamp, value: m.active_users })),
      memory_usage: metrics.map(m => ({ timestamp: m.timestamp, value: m.memory_usage })),
    };

    return {
      health,
      metrics,
      alerts,
      charts,
    };
  }

  // Helper methods for collecting metrics
  private async getAverageResponseTime(): Promise<number> {
    // In production, this would measure actual HTTP response times
    return 150; // Mock 150ms average
  }

  private getMemoryUsage(): number {
    // In production, this would use process.memoryUsage()
    return 0.3; // Mock 30% usage
  }

  private getCPUUsage(): number {
    // In production, this would use os.cpus()
    return 0.2; // Mock 20% usage
  }

  private async getDatabaseConnectionCount(): Promise<number> {
    try {
      const query = await import('@/config/database');
      const result = await query.query('SELECT COUNT(*) as count FROM pg_stat_activity');
      return parseInt(result.rows[0].count) || 0;
    } catch (error) {
      return 0;
    }
  }

  private async getRedisConnectionCount(): Promise<number> {
    // In production, this would check Redis connections
    return 5; // Mock 5 connections
  }

  private async getTotalAPICalls(): Promise<number> {
    // In production, this would count API calls from logs or metrics
    return 1500; // Mock 1500 calls
  }

  private async getFailedAPICalls(): Promise<number> {
    // In production, this would count failed API calls
    return 15; // Mock 15 failures
  }

  private async getMessagesProcessed(): Promise<number> {
    try {
      const query = await import('@/config/database');
      const result = await query.query('SELECT COUNT(*) as count FROM messages WHERE created_at >= NOW() - INTERVAL \'1 hour\'');
      return parseInt(result.rows[0].count) || 0;
    } catch (error) {
      return 0;
    }
  }

  private async getActiveUsers(): Promise<number> {
    try {
      const query = await import('@/config/database');
      const result = await query.query('SELECT COUNT(DISTINCT user_id) as count FROM conversations WHERE updated_at >= NOW() - INTERVAL \'1 hour\'');
      return parseInt(result.rows[0].count) || 0;
    } catch (error) {
      return 0;
    }
  }

  private async getErrorRate(): Promise<number> {
    try {
      const query = await import('@/config/database');
      const result = await query.query(`
        SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE delivery_status = 'failed') as failed
        FROM messages
        WHERE created_at >= NOW() - INTERVAL '1 hour'
      `);

      const total = parseInt(result.rows[0].total) || 1;
      const failed = parseInt(result.rows[0].failed) || 0;
      return failed / total;
    } catch (error) {
      return 0;
    }
  }

  // Notification methods (placeholders)
  private async sendEmailAlert(alert: AlertNotification): Promise<void> {
    logger.info('Email alert would be sent:', alert.message);
  }

  private async sendSlackAlert(alert: AlertNotification): Promise<void> {
    logger.info('Slack alert would be sent:', alert.message);
  }

  private async sendSMSAlert(alert: AlertNotification): Promise<void> {
    logger.info('SMS alert would be sent:', alert.message);
  }

  // Storage methods (placeholders)
  private async storeMetrics(metrics: PerformanceMetrics): Promise<void> {
    // In production, store in database or time-series database
    logger.debug('Metrics stored:', metrics);
  }

  private async storeHealthStatus(health: SystemHealth): Promise<void> {
    // In production, store in database
    logger.debug('Health status stored:', health);
  }

  /**
   * Cleanup method for graceful shutdown
   */
  cleanup(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
    }
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }
  }
}

// Export singleton instance
export const performanceMonitoringService = new PerformanceMonitoringService();
export default PerformanceMonitoringService;

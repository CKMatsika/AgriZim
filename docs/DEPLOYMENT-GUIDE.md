# AGRIVI AI Engage - Deployment & DevOps Configuration

## 🚀 Production Deployment Guide

This guide covers the complete deployment setup for AGRIVI AI Engage on various platforms.

### Prerequisites

- Node.js 18+
- Docker & Docker Compose
- PostgreSQL 15+
- Redis 7+
- SSL certificates (for production)

## 🐳 Docker Configuration

### Production Dockerfile
```dockerfile
FROM node:18-alpine AS base

# Install dumb-init for proper signal handling
RUN apk add --no-cache dumb-init curl

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production && npm cache clean --force

# Create non-root user
RUN addgroup -g 1001 -S nodejs && adduser -S agrivi -u 1001

# Production stage
FROM base AS production

# Copy built application
COPY --chown=agrivi:nodejs dist ./dist
COPY --chown=agrivi:nodejs src/config/database.ts ./dist/config/
COPY --chown=agrivi:nodejs src/database/migrate.ts ./dist/database/
COPY --chown=agrivi:nodejs src/database/seed.ts ./dist/database/

# Create necessary directories
RUN mkdir -p logs tmp && chown -R agrivi:nodejs logs tmp

# Change ownership
RUN chown -R agrivi:nodejs /app
USER agrivi

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

# Use dumb-init to handle signals properly
ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["npm", "start"]
```

### Docker Compose for Production
```yaml
version: '3.8'

services:
  # PostgreSQL Database
  postgres:
    image: postgres:15-alpine
    container_name: agrivi-postgres-prod
    restart: always
    environment:
      POSTGRES_DB: agrivi_prod
      POSTGRES_USER: agrivi_user
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_prod_data:/var/lib/postgresql/data
    networks:
      - agrivi-network

  # Redis Cache
  redis:
    image: redis:7-alpine
    container_name: agrivi-redis-prod
    restart: always
    command: redis-server --appendonly yes --requirepass ${REDIS_PASSWORD}
    volumes:
      - redis_prod_data:/data
    networks:
      - agrivi-network

  # Application
  app:
    build:
      context: .
      dockerfile: Dockerfile
      target: production
    container_name: agrivi-app-prod
    restart: always
    environment:
      NODE_ENV: production
      PORT: 3000
      DATABASE_URL: postgresql://agrivi_user:${DB_PASSWORD}@postgres:5432/agrivi_prod
      REDIS_URL: redis://redis:6379
      JWT_SECRET: ${JWT_SECRET}
      # Add other environment variables
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    networks:
      - agrivi-network

  # Nginx Reverse Proxy
  nginx:
    image: nginx:alpine
    container_name: agrivi-nginx-prod
    restart: always
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./docker/nginx/prod.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - app
    networks:
      - agrivi-network

volumes:
  postgres_prod_data:
  redis_prod_data:

networks:
  agrivi-network:
    driver: bridge
```

## 🚀 Deployment Platforms

### Render (Recommended)

1. **Connect Repository**
   ```bash
   # Connect your GitHub repository to Render
   # Go to https://render.com and create new Web Service
   ```

2. **Environment Variables**
   ```bash
   NODE_ENV=production
   DATABASE_URL=postgresql://user:pass@host:5432/db
   REDIS_URL=redis://host:port
   JWT_SECRET=your-super-secret-jwt-key
   # Add all required environment variables
   ```

3. **Build Settings**
   - Runtime: Node.js
   - Build Command: `npm run build`
   - Start Command: `npm start`

### Railway

```bash
# Install Railway CLI
npm i -g @railway/cli

# Deploy
railway login
railway link
railway up
```

### DigitalOcean App Platform

1. **Create App**
   - Choose GitHub integration
   - Select Node.js runtime
   - Configure environment variables

2. **Database Setup**
   - Add PostgreSQL managed database
   - Add Redis managed database

## 🔧 CI/CD Pipeline

### GitHub Actions (Recommended)

```yaml
name: Deploy to Production

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v3

    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
        cache: 'npm'

    - name: Install dependencies
      run: npm ci

    - name: Run tests
      run: npm test

    - name: Build application
      run: npm run build

    - name: Run database migrations
      run: npm run db:migrate
      env:
        DATABASE_URL: ${{ secrets.DATABASE_URL }}

    - name: Deploy to Render
      run: |
        curl -X POST \
        -H "Authorization: Bearer ${{ secrets.RENDER_API_KEY }}" \
        -H "Content-Type: application/json" \
        -d '{"serviceId": "${{ secrets.RENDER_SERVICE_ID }}"}' \
        https://api.render.com/v1/services/${{ secrets.RENDER_SERVICE_ID }}/deploys
```

## 📊 Monitoring & Observability

### Application Monitoring

```typescript
// src/services/monitoringService.ts
import * as prometheus from 'prom-client';

export class MonitoringService {
  private register = new prometheus.Registry();

  constructor() {
    this.initializeMetrics();
  }

  private initializeMetrics(): void {
    // HTTP request duration
    const httpRequestDuration = new prometheus.Histogram({
      name: 'http_request_duration_seconds',
      help: 'Duration of HTTP requests in seconds',
      labelNames: ['method', 'route', 'status_code'],
      buckets: [0.1, 0.5, 1, 2, 5],
    });

    // Message processing counter
    const messagesProcessed = new prometheus.Counter({
      name: 'messages_processed_total',
      help: 'Total number of messages processed',
      labelNames: ['type', 'status'],
    });

    // Database query duration
    const dbQueryDuration = new prometheus.Histogram({
      name: 'db_query_duration_seconds',
      help: 'Database query duration in seconds',
      labelNames: ['operation'],
      buckets: [0.01, 0.05, 0.1, 0.5, 1],
    });

    this.register.registerMetric(httpRequestDuration);
    this.register.registerMetric(messagesProcessed);
    this.register.registerMetric(dbQueryDuration);
  }

  async getMetrics(): Promise<string> {
    return this.register.metrics();
  }

  recordHTTPRequest(method: string, route: string, statusCode: number, duration: number): void {
    // Record HTTP request metrics
  }

  recordMessageProcessed(type: string, status: string): void {
    // Record message processing metrics
  }
}
```

### Health Check Endpoints

```typescript
// src/routes/health.ts
import express from 'express';

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: process.env.npm_package_version,
      database: await checkDatabaseHealth(),
      redis: await checkRedisHealth(),
      external_apis: await checkExternalAPIsHealth(),
    };

    const statusCode = health.database && health.redis ? 200 : 503;
    res.status(statusCode).json(health);
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
```

## 🔒 Security Configuration

### Environment Variables Template

```bash
# Database
DATABASE_URL=postgresql://username:password@host:5432/database
REDIS_URL=redis://username:password@host:port

# Authentication
JWT_SECRET=your-super-secret-jwt-key-here
JWT_REFRESH_SECRET=your-refresh-token-secret-here

# WhatsApp Business API
WHATSAPP_TOKEN=your_whatsapp_business_token
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
WHATSAPP_VERIFY_TOKEN=your_verify_token

# External APIs
AMA_API_KEY=your_ama_api_key
MSD_API_KEY=your_msd_api_key
GMB_API_KEY=your_gmb_api_key
SEEDCO_API_KEY=your_seedco_api_key
COMPLEX_HOLDINGS_API_KEY=your_complex_holdings_api_key

# Payment Processing
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
PAYPAL_CLIENT_ID=your_paypal_client_id
PAYPAL_CLIENT_SECRET=your_paypal_client_secret

# Monitoring
SENTRY_DSN=your_sentry_dsn

# Deployment Platform
RENDER_API_KEY=your_render_api_key
RENDER_SERVICE_ID=your_render_service_id
```

### SSL/TLS Configuration

```nginx
# Nginx SSL configuration for production
server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate /etc/nginx/ssl/cert.pem;
    ssl_certificate_key /etc/nginx/ssl/key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES128-GCM-SHA256:ECDHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;

    # Security headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    location / {
        proxy_pass http://agrivi_app;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 🚨 Error Handling & Alerts

### Centralized Error Management

```typescript
// src/services/errorService.ts
import * as Sentry from '@sentry/node';

export class ErrorService {
  static initialize(): void {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.NODE_ENV,
      tracesSampleRate: 1.0,
    });
  }

  static captureException(error: Error, context?: any): void {
    if (context) {
      Sentry.withScope((scope) => {
        scope.setContext('additional_info', context);
        Sentry.captureException(error);
      });
    } else {
      Sentry.captureException(error);
    }
  }

  static captureMessage(message: string, level: 'info' | 'warning' | 'error' = 'info'): void {
    Sentry.captureMessage(message, level);
  }
}
```

### Alert Configuration

```typescript
// src/services/alertService.ts
export class AlertService {
  private static alertThresholds = {
    error_rate: 0.05, // 5% error rate
    response_time: 2000, // 2 seconds
    api_failures: 10, // 10 consecutive failures
  };

  static async checkAndSendAlerts(): Promise<void> {
    // Check error rates
    const errorRate = await this.getErrorRate();
    if (errorRate > this.alertThresholds.error_rate) {
      await this.sendAlert('high_error_rate', { errorRate });
    }

    // Check response times
    const avgResponseTime = await this.getAverageResponseTime();
    if (avgResponseTime > this.alertThresholds.response_time) {
      await this.sendAlert('slow_response', { avgResponseTime });
    }

    // Check API health
    const apiFailures = await this.getAPIFailures();
    if (apiFailures > this.alertThresholds.api_failures) {
      await this.sendAlert('api_failures', { apiFailures });
    }
  }

  private static async sendAlert(type: string, data: any): Promise<void> {
    // Send alerts via email, Slack, SMS, etc.
    console.log(`🚨 Alert: ${type}`, data);
  }
}
```

## 📈 Performance Optimization

### Database Optimization

```sql
-- Create optimized indexes for common queries
CREATE INDEX CONCURRENTLY idx_conversations_user_status ON conversations(user_id, status);
CREATE INDEX CONCURRENTLY idx_conversations_last_message ON conversations(last_message_at DESC);
CREATE INDEX CONCURRENTLY idx_messages_conversation_created ON messages(conversation_id, created_at DESC);
CREATE INDEX CONCURRENTLY idx_messages_user_created ON messages(user_id, created_at DESC);
CREATE INDEX CONCURRENTLY idx_users_subscription_tier ON users(subscription_tier);
CREATE INDEX CONCURRENTLY idx_users_location_district ON users(location_district);

-- Partition large tables by date
CREATE TABLE messages_y2024m01 PARTITION OF messages FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
CREATE TABLE messages_y2024m02 PARTITION OF messages FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');

-- Create materialized view for analytics
CREATE MATERIALIZED VIEW daily_user_activity AS
SELECT
  DATE(created_at) as activity_date,
  COUNT(DISTINCT user_id) as active_users,
  COUNT(*) as total_messages,
  COUNT(*) FILTER (WHERE direction = 'inbound') as inbound_messages,
  COUNT(*) FILTER (WHERE direction = 'outbound') as outbound_messages
FROM messages
GROUP BY DATE(created_at)
ORDER BY activity_date DESC;
```

### Caching Strategy

```typescript
// src/services/cacheService.ts
import Redis from 'ioredis';

export class CacheService {
  private redis: Redis;
  private defaultTTL = 3600; // 1 hour

  constructor() {
    this.redis = new Redis(process.env.REDIS_URL);
  }

  async get(key: string): Promise<any> {
    const cached = await this.redis.get(key);
    return cached ? JSON.parse(cached) : null;
  }

  async set(key: string, value: any, ttl: number = this.defaultTTL): Promise<void> {
    await this.redis.setex(key, ttl, JSON.stringify(value));
  }

  async delete(key: string): Promise<void> {
    await this.redis.del(key);
  }

  // Cache weather data for 30 minutes
  async getCachedWeather(location: string): Promise<any> {
    return this.get(`weather:${location}`);
  }

  async setCachedWeather(location: string, data: any): Promise<void> {
    await this.set(`weather:${location}`, data, 1800); // 30 minutes
  }

  // Cache market prices for 15 minutes
  async getCachedMarketPrices(crop: string, location: string): Promise<any> {
    return this.get(`market:${crop}:${location}`);
  }

  async setCachedMarketPrices(crop: string, location: string, data: any): Promise<void> {
    await this.set(`market:${crop}:${location}`, data, 900); // 15 minutes
  }
}
```

## 🔄 Backup & Recovery

### Automated Backup Script

```bash
#!/bin/bash
# backup.sh - Automated backup script

BACKUP_DIR="/backup/agrivi"
DATE=$(date +%Y%m%d_%H%M%S)

# Create backup directory
mkdir -p $BACKUP_DIR

# Backup PostgreSQL
docker exec agrivi-postgres-prod pg_dump -U agrivi_user agrivi_prod > $BACKUP_DIR/postgres_$DATE.sql

# Backup Redis
docker exec agrivi-redis-prod redis-cli SAVE
cp /data/dump.rdb $BACKUP_DIR/redis_$DATE.rdb

# Compress backups
tar -czf $BACKUP_DIR/backup_$DATE.tar.gz $BACKUP_DIR/*_$DATE.*

# Clean old backups (keep last 7 days)
find $BACKUP_DIR -name "backup_*.tar.gz" -type f -mtime +7 -delete

# Upload to cloud storage (optional)
aws s3 cp $BACKUP_DIR/backup_$DATE.tar.gz s3://agrivi-backups/

echo "Backup completed: $BACKUP_DIR/backup_$DATE.tar.gz"
```

## 🚀 Deployment Checklist

### Pre-Deployment
- [ ] Environment variables configured
- [ ] Database migrations ready
- [ ] SSL certificates installed
- [ ] API keys obtained and tested
- [ ] Monitoring setup complete
- [ ] Backup strategy implemented

### Deployment
- [ ] Database backup created
- [ ] Application build tested
- [ ] Health checks passing
- [ ] Load testing completed
- [ ] Rollback plan ready

### Post-Deployment
- [ ] Monitor error rates
- [ ] Verify API integrations
- [ ] Test payment flows
- [ ] Confirm WhatsApp webhook
- [ ] Validate analytics tracking

## 📞 Support & Maintenance

### Regular Maintenance Tasks
- Database vacuuming and optimization
- Log rotation and cleanup
- SSL certificate renewal
- Dependency updates
- Security patches

### Emergency Procedures
- Database restoration from backup
- Application rollback process
- Incident response plan
- Customer communication templates

---

**🚀 AGRIVI AI Engage is now deployment-ready for production environments!**

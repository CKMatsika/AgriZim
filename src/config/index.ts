import dotenv from 'dotenv';
import Joi from 'joi';

// Load environment variables
dotenv.config();

/**
 * Environment configuration schema validation
 */
const configSchema = Joi.object({
  // Server
  NODE_ENV: Joi.string().valid('development', 'staging', 'production', 'test').default('development'),
  PORT: Joi.number().default(3000),
  FRONTEND_URL: Joi.string().uri().default('http://localhost:3001'),

  // Database
  DATABASE_URL: Joi.string().required(),
  REDIS_URL: Joi.string().default('redis://localhost:6379'),
  MONGODB_URL: Joi.string().default('mongodb://localhost:27017/agrivi_conversations'),

  // WhatsApp
  WHATSAPP_TOKEN: Joi.string().required(),
  WHATSAPP_PHONE_NUMBER_ID: Joi.string().required(),
  WHATSAPP_VERIFY_TOKEN: Joi.string().required(),

  // Twilio (Alternative)
  TWILIO_ACCOUNT_SID: Joi.string().optional(),
  TWILIO_AUTH_TOKEN: Joi.string().optional(),
  TWILIO_PHONE_NUMBER: Joi.string().optional(),

  // External APIs
  OPENWEATHER_API_KEY: Joi.string().required(),
  GOOGLE_MAPS_API_KEY: Joi.string().optional(),
  ZIMBABWE_MET_API_KEY: Joi.string().optional(),
  AMA_API_KEY: Joi.string().optional(),

  // Payments
  ECOCASH_API_KEY: Joi.string().optional(),
  TELECASH_API_KEY: Joi.string().optional(),
  USSD_GATEWAY_URL: Joi.string().optional(),

  // Security
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default('24h'),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),
  ENCRYPTION_KEY: Joi.string().length(32).required(),

  // Logging
  LOG_LEVEL: Joi.string().valid('error', 'warn', 'info', 'debug').default('info'),
  LOG_FILE: Joi.string().default('logs/app.log'),

  // Monitoring
  SENTRY_DSN: Joi.string().optional(),
  DATADOG_API_KEY: Joi.string().optional(),

  // File Upload
  MAX_FILE_SIZE: Joi.number().default(10485760),
  UPLOAD_DIR: Joi.string().default('uploads/'),

  // Redis
  REDIS_HOST: Joi.string().default('localhost'),
  REDIS_PORT: Joi.number().default(6379),
  REDIS_PASSWORD: Joi.string().allow('').optional(),

  // Email
  SMTP_HOST: Joi.string().optional(),
  SMTP_PORT: Joi.number().optional(),
  SMTP_USER: Joi.string().optional(),
  SMTP_PASS: Joi.string().optional(),

  // Admin
  ADMIN_EMAIL: Joi.string().email().required(),
  ADMIN_PASSWORD: Joi.string().min(8).required(),

  // Feature Flags
  ENABLE_SMS: Joi.boolean().default(true),
  ENABLE_EMAIL_NOTIFICATIONS: Joi.boolean().default(true),
  ENABLE_ADVANCED_ANALYTICS: Joi.boolean().default(false),
  ENABLE_MARKETPLACE: Joi.boolean().default(false),

  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: Joi.number().default(900000),
  RATE_LIMIT_MAX_REQUESTS: Joi.number().default(100),

  // Cache
  CACHE_TTL: Joi.number().default(3600),
  SESSION_TTL: Joi.number().default(1800)
}).unknown(true);

/**
 * Validate configuration and throw error if invalid
 */
const { error, value: validatedConfig } = configSchema.validate(process.env);

if (error) {
  throw new Error(`Configuration validation error: ${error.message}`);
}

/**
 * Application configuration object
 */
export const config = {
  // Server
  env: validatedConfig.NODE_ENV,
  port: validatedConfig.PORT,
  frontendUrl: validatedConfig.FRONTEND_URL,
  isDevelopment: validatedConfig.NODE_ENV === 'development',
  isProduction: validatedConfig.NODE_ENV === 'production',
  isTest: validatedConfig.NODE_ENV === 'test',

  // Database
  database: {
    url: validatedConfig.DATABASE_URL,
  },
  redis: {
    url: validatedConfig.REDIS_URL,
    host: validatedConfig.REDIS_HOST,
    port: validatedConfig.REDIS_PORT,
    password: validatedConfig.REDIS_PASSWORD,
  },
  mongodb: {
    url: validatedConfig.MONGODB_URL,
  },

  // WhatsApp
  whatsapp: {
    token: validatedConfig.WHATSAPP_TOKEN,
    phoneNumberId: validatedConfig.WHATSAPP_PHONE_NUMBER_ID,
    verifyToken: validatedConfig.WHATSAPP_VERIFY_TOKEN,
  },

  // Twilio
  twilio: {
    accountSid: validatedConfig.TWILIO_ACCOUNT_SID,
    authToken: validatedConfig.TWILIO_AUTH_TOKEN,
    phoneNumber: validatedConfig.TWILIO_PHONE_NUMBER,
  },

  // External APIs
  apis: {
    openWeather: validatedConfig.OPENWEATHER_API_KEY,
    googleMaps: validatedConfig.GOOGLE_MAPS_API_KEY,
    zimbabweMet: validatedConfig.ZIMBABWE_MET_API_KEY,
    ama: validatedConfig.AMA_API_KEY,
  },

  // Payments
  payments: {
    ecocash: validatedConfig.ECOCASH_API_KEY,
    telecash: validatedConfig.TELECASH_API_KEY,
    ussdGateway: validatedConfig.USSD_GATEWAY_URL,
  },

  // Security
  jwt: {
    secret: validatedConfig.JWT_SECRET,
    refreshSecret: validatedConfig.JWT_REFRESH_SECRET,
    expiresIn: validatedConfig.JWT_EXPIRES_IN,
    refreshExpiresIn: validatedConfig.JWT_REFRESH_EXPIRES_IN,
  },
  encryption: {
    key: validatedConfig.ENCRYPTION_KEY,
  },

  // Logging
  logging: {
    level: validatedConfig.LOG_LEVEL,
    file: validatedConfig.LOG_FILE,
  },

  // Monitoring
  monitoring: {
    sentryDsn: validatedConfig.SENTRY_DSN,
    datadogApiKey: validatedConfig.DATADOG_API_KEY,
  },

  // File Upload
  upload: {
    maxFileSize: validatedConfig.MAX_FILE_SIZE,
    uploadDir: validatedConfig.UPLOAD_DIR,
  },

  // Email
  email: {
    host: validatedConfig.SMTP_HOST,
    port: validatedConfig.SMTP_PORT,
    user: validatedConfig.SMTP_USER,
    pass: validatedConfig.SMTP_PASS,
  },

  // Admin
  admin: {
    email: validatedConfig.ADMIN_EMAIL,
    password: validatedConfig.ADMIN_PASSWORD,
  },

  // Feature Flags
  features: {
    sms: validatedConfig.ENABLE_SMS,
    emailNotifications: validatedConfig.ENABLE_EMAIL_NOTIFICATIONS,
    advancedAnalytics: validatedConfig.ENABLE_ADVANCED_ANALYTICS,
    marketplace: validatedConfig.ENABLE_MARKETPLACE,
  },

  // Rate Limiting
  rateLimit: {
    windowMs: validatedConfig.RATE_LIMIT_WINDOW_MS,
    maxRequests: validatedConfig.RATE_LIMIT_MAX_REQUESTS,
  },

  // Cache
  cache: {
    ttl: validatedConfig.CACHE_TTL,
    sessionTtl: validatedConfig.SESSION_TTL,
  }
};

export default config;

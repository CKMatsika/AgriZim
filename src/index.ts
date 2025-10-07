import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import dotenv from 'dotenv';
import { errorHandler } from '@/middleware/errorHandler';
import { notFoundHandler } from '@/middleware/notFoundHandler';
import { rateLimitMiddleware } from '@/middleware/rateLimit';
import { logger } from '@/utils/logger';

// Import routes
import authRoutes from '@/routes/auth';
import whatsappRoutes from '@/routes/whatsapp';
import userRoutes from '@/routes/users';
import conversationRoutes from '@/routes/conversations';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3001',
  credentials: true
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Compression middleware
app.use(compression());

// Rate limiting
app.use('/api/', rateLimitMiddleware);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV || 'development'
  });
});

// API routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/whatsapp', whatsappRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/conversations', conversationRoutes);

// API documentation endpoint
app.get('/api', (req, res) => {
  res.json({
    name: 'AGRIVI AI Engage API',
    version: '1.0.0',
    description: 'Intelligent AgriFood Ecosystem Platform for Zimbabwe',
    endpoints: {
      auth: '/api/v1/auth',
      whatsapp: '/api/v1/whatsapp',
      users: '/api/v1/users',
      conversations: '/api/v1/conversations',
      health: '/health'
    }
  });
});

// Error handling middleware (must be last)
app.use(notFoundHandler);
app.use(errorHandler);

// Start server
if (require.main === module) {
  app.listen(PORT, () => {
    logger.info(`🚀 AGRIVI AI Engage server running on port ${PORT}`);
    logger.info(`📊 Health check available at http://localhost:${PORT}/health`);
    logger.info(`📚 API documentation at http://localhost:${PORT}/api`);
  });
}

export default app;

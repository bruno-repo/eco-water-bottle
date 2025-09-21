import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';

import { connectDB } from './config/database';
import { connectRedis } from './config/redis';
import authRoutes from './routes/auth';
import productRoutes from './routes/products';
import newsletterRoutes from './routes/newsletter';
import { errorHandler } from './middleware/errorHandler';
import { performanceMiddleware, metricsEndpoint, getHealthStatus } from './middleware/performance';
import { seedProducts } from './utils/seedData';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
});

// Middleware
app.use(helmet());
app.use(compression());
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://your-frontend-domain.com'] 
    : ['http://localhost:3000'],
  credentials: true
}));
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(limiter);

// Performance monitoring middleware
app.use(performanceMiddleware);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/newsletter', newsletterRoutes);

// Health check with detailed status
app.get('/health', (req, res) => {
  const healthStatus = getHealthStatus();
  res.status(healthStatus.status === 'unhealthy' ? 503 : 200).json({ 
    status: healthStatus.status,
    timestamp: new Date().toISOString(),
    uptime: healthStatus.uptime,
    errorRate: healthStatus.errorRate,
    averageResponseTime: healthStatus.averageResponseTime
  });
});

// Prometheus metrics endpoint
app.get('/metrics', metricsEndpoint);

// Error handling
app.use(errorHandler);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Start server
const startServer = async () => {
  try {
    await connectDB();
    
    // Seed sample products
    await seedProducts();
    
    try {
      await connectRedis();
    } catch (redisError) {
      console.warn('⚠️ Redis connection failed, continuing without cache:', redisError instanceof Error ? redisError.message : String(redisError));
    }
    
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📊 Health check: http://localhost:${PORT}/health`);
      console.log(`🔗 API Base URL: http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
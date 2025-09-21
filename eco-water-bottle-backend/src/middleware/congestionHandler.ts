import { Request, Response, NextFunction } from 'express';
import { cache } from '../config/redis';

interface CongestionMetrics {
  requestCount: number;
  errorCount: number;
  lastReset: number;
  isCongested: boolean;
}

class CongestionHandler {
  private metrics: CongestionMetrics = {
    requestCount: 0,
    errorCount: 0,
    lastReset: Date.now(),
    isCongested: false
  };

  private readonly WINDOW_SIZE = 60000; // 1 minute
  private readonly MAX_REQUESTS = 1000; // Max requests per minute
  private readonly ERROR_THRESHOLD = 0.1; // 10% error rate threshold

  updateMetrics(isError: boolean = false) {
    const now = Date.now();
    
    // Reset metrics if window has passed
    if (now - this.metrics.lastReset > this.WINDOW_SIZE) {
      this.metrics = {
        requestCount: 0,
        errorCount: 0,
        lastReset: now,
        isCongested: false
      };
    }

    this.metrics.requestCount++;
    if (isError) {
      this.metrics.errorCount++;
    }

    // Check for congestion
    const errorRate = this.metrics.errorCount / this.metrics.requestCount;
    const isHighLoad = this.metrics.requestCount > this.MAX_REQUESTS;
    const isHighErrorRate = errorRate > this.ERROR_THRESHOLD;

    this.metrics.isCongested = isHighLoad || isHighErrorRate;
  }

  isCongested(): boolean {
    return this.metrics.isCongested;
  }

  getMetrics() {
    return {
      ...this.metrics,
      errorRate: this.metrics.requestCount > 0 ? this.metrics.errorCount / this.metrics.requestCount : 0,
      requestsPerMinute: this.metrics.requestCount
    };
  }
}

const congestionHandler = new CongestionHandler();

// Circuit breaker pattern
class CircuitBreaker {
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';
  private failureCount = 0;
  private lastFailureTime = 0;
  private readonly failureThreshold = 5;
  private readonly timeout = 60000; // 1 minute

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime > this.timeout) {
        this.state = 'HALF_OPEN';
      } else {
        throw new Error('Circuit breaker is OPEN');
      }
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess() {
    this.failureCount = 0;
    this.state = 'CLOSED';
  }

  private onFailure() {
    this.failureCount++;
    this.lastFailureTime = Date.now();
    
    if (this.failureCount >= this.failureThreshold) {
      this.state = 'OPEN';
    }
  }

  getState() {
    return {
      state: this.state,
      failureCount: this.failureCount,
      lastFailureTime: this.lastFailureTime
    };
  }
}

const circuitBreaker = new CircuitBreaker();

// Congestion-aware middleware
export const congestionMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Check if system is congested
  if (congestionHandler.isCongested()) {
    // Return cached response if available
    const cacheKey = `congestion:${req.originalUrl}`;
    
    cache.get(cacheKey).then(cachedResponse => {
      if (cachedResponse) {
        res.set('X-Cached-Response', 'true');
        res.set('X-Congestion-Mode', 'true');
        return res.json(JSON.parse(cachedResponse));
      }
      
      // If no cache, return 503 with retry-after
      res.status(503).json({
        error: 'Service temporarily unavailable due to high load',
        retryAfter: 30,
        message: 'Please try again in a few moments'
      });
    }).catch(() => {
      res.status(503).json({
        error: 'Service temporarily unavailable due to high load',
        retryAfter: 30,
        message: 'Please try again in a few moments'
      });
    });
    return;
  }

  // Track request
  congestionHandler.updateMetrics();

  // Add congestion headers
  res.set('X-Request-Count', congestionHandler.getMetrics().requestsPerMinute.toString());
  res.set('X-Error-Rate', (congestionHandler.getMetrics().errorRate * 100).toFixed(2) + '%');

  next();
};

// Error tracking middleware
export const errorTrackingMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const originalSend = res.send;
  
  res.send = function(data) {
    // Track errors
    if (res.statusCode >= 400) {
      congestionHandler.updateMetrics(true);
    } else {
      congestionHandler.updateMetrics(false);
    }
    
    return originalSend.call(this, data);
  };
  
  next();
};

// Graceful degradation for database operations
export const gracefulDegradation = async <T>(
  primaryOperation: () => Promise<T>,
  fallbackOperation: () => Promise<T>,
  cacheKey?: string
): Promise<T> => {
  try {
    return await circuitBreaker.execute(primaryOperation);
  } catch (error) {
    console.warn('Primary operation failed, attempting fallback:', error);
    
    // Try fallback operation
    try {
      const fallbackResult = await fallbackOperation();
      
      // Cache fallback result if cache key provided
      if (cacheKey) {
        await cache.set(cacheKey, JSON.stringify(fallbackResult), 300); // 5 minutes
      }
      
      return fallbackResult;
    } catch (fallbackError) {
      console.error('Fallback operation also failed:', fallbackError);
      throw fallbackError;
    }
  }
};

// Queue management for high load
class RequestQueue {
  private queue: Array<() => Promise<any>> = [];
  private processing = 0;
  private readonly maxConcurrent = 10;
  private readonly maxQueueSize = 100;

  async add<T>(operation: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      if (this.queue.length >= this.maxQueueSize) {
        reject(new Error('Queue is full, please try again later'));
        return;
      }

      this.queue.push(async () => {
        try {
          const result = await operation();
          resolve(result);
        } catch (error) {
          reject(error);
        }
      });

      this.process();
    });
  }

  private async process() {
    if (this.processing >= this.maxConcurrent || this.queue.length === 0) {
      return;
    }

    this.processing++;
    const operation = this.queue.shift();
    
    if (operation) {
      try {
        await operation();
      } finally {
        this.processing--;
        this.process(); // Process next item
      }
    }
  }

  getStats() {
    return {
      queueLength: this.queue.length,
      processing: this.processing,
      maxConcurrent: this.maxConcurrent,
      maxQueueSize: this.maxQueueSize
    };
  }
}

const requestQueue = new RequestQueue();

export const queueMiddleware = (req: Request, res: Response, next: NextFunction) => {
  if (congestionHandler.isCongested()) {
    requestQueue.add(async () => {
      return new Promise<void>((resolve, reject) => {
        const originalEnd = res.end;
        res.end = function(chunk?: any, encodingOrCb?: BufferEncoding | (() => void), cb?: () => void) {
          let result;
          if (typeof encodingOrCb === 'function') {
            result = (originalEnd as any).call(this, chunk, encodingOrCb);
          } else {
            result = (originalEnd as any).call(this, chunk, encodingOrCb, cb);
          }
          resolve();
          return result;
        };
        
        next();
      });
    }).catch(error => {
      res.status(503).json({
        error: 'Request queue is full',
        message: 'Please try again later'
      });
    });
  } else {
    next();
  }
};

export const getCongestionMetrics = () => ({
  congestion: congestionHandler.getMetrics(),
  circuitBreaker: circuitBreaker.getState(),
  queue: requestQueue.getStats()
});
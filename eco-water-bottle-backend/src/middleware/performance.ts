import { Request, Response, NextFunction } from 'express';
import { performance } from 'perf_hooks';

interface PerformanceMetrics {
  requestCount: number;
  totalResponseTime: number;
  averageResponseTime: number;
  errorCount: number;
  lastRequestTime: number;
}

class PerformanceMonitor {
  private metrics: Map<string, PerformanceMetrics> = new Map();
  private startTime = Date.now();

  recordRequest(req: Request, res: Response, responseTime: number) {
    const route = `${req.method} ${req.route?.path || req.path}`;
    const existing = this.metrics.get(route) || {
      requestCount: 0,
      totalResponseTime: 0,
      averageResponseTime: 0,
      errorCount: 0,
      lastRequestTime: 0
    };

    existing.requestCount++;
    existing.totalResponseTime += responseTime;
    existing.averageResponseTime = existing.totalResponseTime / existing.requestCount;
    existing.lastRequestTime = Date.now();

    if (res.statusCode >= 400) {
      existing.errorCount++;
    }

    this.metrics.set(route, existing);
  }

  getMetrics() {
    const uptime = Date.now() - this.startTime;
    const routes = Array.from(this.metrics.entries()).map(([route, metrics]) => ({
      route,
      ...metrics,
      errorRate: metrics.requestCount > 0 ? (metrics.errorCount / metrics.requestCount) * 100 : 0
    }));

    return {
      uptime,
      totalRequests: Array.from(this.metrics.values()).reduce((sum, m) => sum + m.requestCount, 0),
      totalErrors: Array.from(this.metrics.values()).reduce((sum, m) => sum + m.errorCount, 0),
      routes: routes.sort((a, b) => b.requestCount - a.requestCount)
    };
  }

  getHealthStatus() {
    const metrics = this.getMetrics();
    const errorRate = metrics.totalRequests > 0 ? (metrics.totalErrors / metrics.totalRequests) * 100 : 0;
    const avgResponseTime = metrics.routes.reduce((sum, r) => sum + r.averageResponseTime, 0) / metrics.routes.length;

    let status = 'healthy';
    if (errorRate > 5 || avgResponseTime > 1000) {
      status = 'degraded';
    }
    if (errorRate > 10 || avgResponseTime > 2000) {
      status = 'unhealthy';
    }

    return {
      status,
      errorRate: Math.round(errorRate * 100) / 100,
      averageResponseTime: Math.round(avgResponseTime * 100) / 100,
      uptime: metrics.uptime
    };
  }
}

const performanceMonitor = new PerformanceMonitor();

export const performanceMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const startTime = performance.now();

  res.on('finish', () => {
    const endTime = performance.now();
    const responseTime = endTime - startTime;
    performanceMonitor.recordRequest(req, res, responseTime);
  });

  next();
};

export const getPerformanceMetrics = () => performanceMonitor.getMetrics();
export const getHealthStatus = () => performanceMonitor.getHealthStatus();

// Memory usage monitoring
export const getMemoryUsage = () => {
  const usage = process.memoryUsage();
  return {
    rss: Math.round(usage.rss / 1024 / 1024 * 100) / 100, // MB
    heapTotal: Math.round(usage.heapTotal / 1024 / 1024 * 100) / 100, // MB
    heapUsed: Math.round(usage.heapUsed / 1024 / 1024 * 100) / 100, // MB
    external: Math.round(usage.external / 1024 / 1024 * 100) / 100, // MB
    arrayBuffers: Math.round(usage.arrayBuffers / 1024 / 1024 * 100) / 100 // MB
  };
};

// CPU usage monitoring
export const getCPUUsage = () => {
  const usage = process.cpuUsage();
  return {
    user: usage.user / 1000000, // Convert to seconds
    system: usage.system / 1000000 // Convert to seconds
  };
};

// Database connection monitoring
export const getDatabaseStats = async () => {
  try {
    const mongoose = require('mongoose');
    const connection = mongoose.connection;
    
    return {
      readyState: connection.readyState,
      host: connection.host,
      port: connection.port,
      name: connection.name,
      collections: Object.keys(connection.collections).length
    };
  } catch (error) {
    return { error: 'Database not connected' };
  }
};

// Prometheus-style metrics endpoint
export const metricsEndpoint = async (req: Request, res: Response) => {
  try {
    const performance = getPerformanceMetrics();
    const memory = getMemoryUsage();
    const cpu = getCPUUsage();
    const health = getHealthStatus();
    const dbStats = await getDatabaseStats();

    const metrics = [
      '# HELP http_requests_total Total number of HTTP requests',
      '# TYPE http_requests_total counter',
      `http_requests_total ${performance.totalRequests}`,
      '',
      '# HELP http_errors_total Total number of HTTP errors',
      '# TYPE http_errors_total counter',
      `http_errors_total ${performance.totalErrors}`,
      '',
      '# HELP http_request_duration_seconds Average HTTP request duration',
      '# TYPE http_request_duration_seconds gauge',
      `http_request_duration_seconds ${performance.routes.reduce((sum, r) => sum + r.averageResponseTime, 0) / performance.routes.length / 1000}`,
      '',
      '# HELP nodejs_memory_usage_bytes Node.js memory usage in bytes',
      '# TYPE nodejs_memory_usage_bytes gauge',
      `nodejs_memory_usage_bytes{type="rss"} ${memory.rss * 1024 * 1024}`,
      `nodejs_memory_usage_bytes{type="heapTotal"} ${memory.heapTotal * 1024 * 1024}`,
      `nodejs_memory_usage_bytes{type="heapUsed"} ${memory.heapUsed * 1024 * 1024}`,
      '',
      '# HELP nodejs_cpu_usage_seconds Node.js CPU usage in seconds',
      '# TYPE nodejs_cpu_usage_seconds gauge',
      `nodejs_cpu_usage_seconds{type="user"} ${cpu.user}`,
      `nodejs_cpu_usage_seconds{type="system"} ${cpu.system}`,
      '',
      '# HELP application_uptime_seconds Application uptime in seconds',
      '# TYPE application_uptime_seconds gauge',
      `application_uptime_seconds ${health.uptime / 1000}`,
      '',
      '# HELP application_health_status Application health status (1=healthy, 0.5=degraded, 0=unhealthy)',
      '# TYPE application_health_status gauge',
      `application_health_status ${health.status === 'healthy' ? 1 : health.status === 'degraded' ? 0.5 : 0}`
    ].join('\n');

    res.set('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
    res.send(metrics);
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate metrics' });
  }
};
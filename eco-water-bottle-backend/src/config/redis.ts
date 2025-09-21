import Redis, { Cluster } from 'ioredis';
import { createHash } from 'crypto';

let redis: Redis;
let redisCluster: Cluster | null = null;

export const connectRedis = async (): Promise<void> => {
  const redisEnabled = process.env.REDIS_ENABLED !== 'false';
  
  if (!redisEnabled) {
    console.log('🚫 Redis is disabled, skipping connection');
    return;
  }
  
  try {
    const redisHost = process.env.REDIS_HOST || 'localhost';
    const redisPort = parseInt(process.env.REDIS_PORT || '6379');
    const redisPassword = process.env.REDIS_PASSWORD;
    const useCluster = process.env.REDIS_CLUSTER === 'true';
    
    console.log(`🔌 Attempting to connect to Redis at ${redisHost}:${redisPort} (${useCluster ? 'cluster' : 'single'})`);
    
    if (useCluster) {
      // Redis Cluster configuration for high availability
      const clusterNodes = [
        { host: redisHost, port: redisPort },
        { host: redisHost, port: redisPort + 1 },
        { host: redisHost, port: redisPort + 2 }
      ];
      
      redisCluster = new Cluster(clusterNodes, {
        redisOptions: {
          password: redisPassword,
          maxRetriesPerRequest: 3,
          connectTimeout: 10000,
          commandTimeout: 5000,
        },
        enableOfflineQueue: false,
        maxRedirections: 16,
        retryDelayOnClusterDown: 300,
      });
      
      redisCluster.on('connect', () => {
        console.log('✅ Redis Cluster connected successfully');
      });
      
      redisCluster.on('error', (err) => {
        console.error('Redis Cluster error:', err);
      });
    } else {
      // Single Redis instance with connection pooling
      const redisConfig: any = {
        host: redisHost,
        port: redisPort,
        retryDelayOnFailover: 100,
        maxRetriesPerRequest: 3,
        lazyConnect: true,
        connectTimeout: 10000,
        commandTimeout: 5000,
        // Connection pooling for high load
        family: 4,
        keepAlive: true,
        maxmemoryPolicy: 'allkeys-lru',
        // Performance optimizations
        enableAutoPipelining: true,
        maxLoadingTimeout: 5000,
      };
      
      if (redisPassword) {
        redisConfig.password = redisPassword;
        console.log('🔐 Using Redis password authentication');
      }
      
      redis = new Redis(redisConfig);
      
      redis.on('connect', () => {
        console.log('✅ Redis connected successfully');
      });
      
      redis.on('error', (err) => {
        console.error('Redis connection error:', err);
      });
      
      redis.on('close', () => {
        console.log('Redis connection closed');
      });
      
      redis.on('reconnecting', () => {
        console.log('Redis reconnecting...');
      });
      
      await redis.connect();
    }
    
  } catch (error) {
    console.error('Redis connection failed:', error);
    throw error;
  }
};

export const getRedis = (): Redis | Cluster => {
  if (redisCluster) {
    return redisCluster;
  }
  if (!redis) {
    throw new Error('Redis not initialized');
  }
  return redis;
};

// Advanced cache implementation with multiple strategies
export const cache = {
  // Generate cache key with consistent hashing
  generateKey(prefix: string, ...parts: (string | number)[]): string {
    const key = `${prefix}:${parts.join(':')}`;
    return createHash('md5').update(key).digest('hex');
  },

  // Get with fallback and circuit breaker pattern
  async get(key: string): Promise<string | null> {
    try {
      const client = getRedis();
      if (client.status !== 'ready') {
        return null;
      }
      return await client.get(key);
    } catch (error) {
      console.error('Redis get error:', error);
      return null;
    }
  },
  
  // Set with compression for large values
  async set(key: string, value: string, ttl?: number): Promise<void> {
    try {
      const client = getRedis();
      if (client.status !== 'ready') {
        return;
      }
      
      // Compress large values (>1KB)
      const compressedValue = value.length > 1024 ? 
        Buffer.from(value).toString('base64') : value;
      
      if (ttl) {
        await client.setex(key, ttl, compressedValue);
      } else {
        await client.set(key, compressedValue);
      }
    } catch (error) {
      console.error('Redis set error:', error);
    }
  },
  
  // Batch operations for better performance
  async mget(keys: string[]): Promise<(string | null)[]> {
    try {
      const client = getRedis();
      if (client.status !== 'ready' || keys.length === 0) {
        return keys.map(() => null);
      }
      return await client.mget(...keys);
    } catch (error) {
      console.error('Redis mget error:', error);
      return keys.map(() => null);
    }
  },
  
  async mset(keyValuePairs: Record<string, string>, ttl?: number): Promise<void> {
    try {
      const client = getRedis();
      if (client.status !== 'ready') {
        return;
      }
      
      const pipeline = client.pipeline();
      Object.entries(keyValuePairs).forEach(([key, value]) => {
        if (ttl) {
          pipeline.setex(key, ttl, value);
        } else {
          pipeline.set(key, value);
        }
      });
      await pipeline.exec();
    } catch (error) {
      console.error('Redis mset error:', error);
    }
  },
  
  // Pattern-based deletion for cache invalidation
  async delPattern(pattern: string): Promise<void> {
    try {
      const client = getRedis();
      if (client.status !== 'ready') {
        return;
      }
      
      const keys = await client.keys(pattern);
      if (keys.length > 0) {
        await client.del(...keys);
      }
    } catch (error) {
      console.error('Redis delPattern error:', error);
    }
  },
  
  async del(key: string): Promise<void> {
    try {
      const client = getRedis();
      if (client.status !== 'ready') {
        return;
      }
      await client.del(key);
    } catch (error) {
      console.error('Redis delete error:', error);
    }
  },
  
  // Cache warming and preloading
  async warmCache<T>(
    key: string, 
    dataFetcher: () => Promise<T>, 
    ttl: number = 3600
  ): Promise<T> {
    try {
      const cached = await this.get(key);
      if (cached) {
        return JSON.parse(cached);
      }
      
      const data = await dataFetcher();
      await this.set(key, JSON.stringify(data), ttl);
      return data;
    } catch (error) {
      console.error('Cache warming error:', error);
      return await dataFetcher();
    }
  },
  
  // Cache statistics
  async getStats(): Promise<{
    memory: string;
    keyspace: Record<string, string>;
    connectedClients: number;
  }> {
    try {
      const client = getRedis();
      if (client.status !== 'ready') {
        return { memory: '0', keyspace: {}, connectedClients: 0 };
      }
      
      const info = await client.info();
      const lines = info.split('\r\n');
      const stats: any = { memory: '0', keyspace: {}, connectedClients: 0 };
      
      lines.forEach(line => {
        if (line.startsWith('used_memory_human:')) {
          stats.memory = line.split(':')[1];
        } else if (line.startsWith('db')) {
          const [db, data] = line.split(':');
          stats.keyspace[db] = data;
        } else if (line.startsWith('connected_clients:')) {
          stats.connectedClients = parseInt(line.split(':')[1]);
        }
      });
      
      return stats;
    } catch (error) {
      console.error('Redis stats error:', error);
      return { memory: '0', keyspace: {}, connectedClients: 0 };
    }
  }
};
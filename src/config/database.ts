import { Pool } from 'pg';
import { config } from '@/config';
import { logger } from '@/utils/logger';

/**
 * PostgreSQL connection pool configuration
 */
const poolConfig = {
  connectionString: config.database.url,
  max: 20, // Maximum number of connections
  idleTimeoutMillis: 30000, // Close idle connections after 30 seconds
  connectionTimeoutMillis: 2000, // Return error after 2 seconds if connection could not be established
  ssl: config.isProduction ? { rejectUnauthorized: false } : false,
};

/**
 * Database connection pool
 */
export const pool = new Pool(poolConfig);

/**
 * Test database connection
 */
export const testConnection = async (): Promise<boolean> => {
  try {
    const client = await pool.connect();
    await client.query('SELECT 1');
    client.release();
    logger.info('✅ Database connection established successfully');
    return true;
  } catch (error) {
    logger.error('❌ Database connection failed:', error);
    return false;
  }
};

/**
 * Close database connection pool
 */
export const closePool = (): Promise<void> => {
  return pool.end();
};

/**
 * Query helper function with error handling
 */
export const query = async (text: string, params?: any[]): Promise<any> => {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;

    // Log slow queries in production
    if (config.isProduction && duration > 1000) {
      logger.warn(`Slow query detected: ${duration}ms`, { query: text, params });
    }

    return result;
  } catch (error) {
    logger.error('Database query error:', { query: text, params, error });
    throw error;
  }
};

/**
 * Transaction helper function
 */
export const transaction = async <T>(
  callback: (client: any) => Promise<T>
): Promise<T> => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('Transaction rolled back:', error);
    throw error;
  } finally {
    client.release();
  }
};

export default pool;

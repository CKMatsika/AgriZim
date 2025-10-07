import { query, transaction } from '@/config/database';
import { logger } from '@/utils/logger';

/**
 * Database migration system for AGRIVI AI Engage
 */

export interface Migration {
  id: string;
  name: string;
  up: (query: any) => Promise<void>;
  down: (query: any) => Promise<void>;
}

/**
 * Create migrations table
 */
export const createMigrationsTable = async (): Promise<void> => {
  const createTableQuery = `
    CREATE TABLE IF NOT EXISTS migrations (
      id VARCHAR(255) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `;

  await query(createTableQuery);
  logger.info('✅ Migrations table created');
};

/**
 * Get executed migrations
 */
export const getExecutedMigrations = async (): Promise<string[]> => {
  const result = await query('SELECT id FROM migrations ORDER BY executed_at ASC');
  return result.rows.map((row: any) => row.id);
};

/**
 * Record migration execution
 */
export const recordMigration = async (migrationId: string, name: string): Promise<void> => {
  await query('INSERT INTO migrations (id, name) VALUES ($1, $2)', [migrationId, name]);
};

/**
 * Remove migration record
 */
export const removeMigration = async (migrationId: string): Promise<void> => {
  await query('DELETE FROM migrations WHERE id = $1', [migrationId]);
};

/**
 * Migration 001: Initial schema
 */
export const migration001: Migration = {
  id: '001_initial_schema',
  name: 'Initial database schema',

  up: async (query: any) => {
    // Users table
    await query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        phone_number VARCHAR(20) UNIQUE NOT NULL,
        language_preference VARCHAR(10) DEFAULT 'en' CHECK (language_preference IN ('en', 'sn', 'nd')),
        location_district VARCHAR(100),
        farm_size DECIMAL,
        crops_grown TEXT[],
        subscription_tier VARCHAR(20) DEFAULT 'free' CHECK (subscription_tier IN ('free', 'premium', 'enterprise')),
        subscription_expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // User profiles table
    await query(`
      CREATE TABLE IF NOT EXISTS user_profiles (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        first_name VARCHAR(100),
        last_name VARCHAR(100),
        farm_location TEXT,
        farm_coordinates JSONB,
        primary_crop VARCHAR(100),
        farming_experience VARCHAR(20) CHECK (farming_experience IN ('beginner', 'intermediate', 'experienced')),
        irrigation_method VARCHAR(100),
        soil_type VARCHAR(100),
        marketing_preferences TEXT[],
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id)
      )
    `);

    // Conversations table
    await query(`
      CREATE TABLE IF NOT EXISTS conversations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        channel VARCHAR(20) NOT NULL CHECK (channel IN ('whatsapp', 'sms', 'web', 'voice')),
        status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'completed', 'escalated', 'abandoned')),
        language VARCHAR(10) DEFAULT 'en' CHECK (language IN ('en', 'sn', 'nd')),
        current_intent VARCHAR(100),
        context_data JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        last_message_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Messages table
    await query(`
      CREATE TABLE IF NOT EXISTS messages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        direction VARCHAR(10) NOT NULL CHECK (direction IN ('inbound', 'outbound')),
        content TEXT NOT NULL,
        message_type VARCHAR(20) DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'location', 'audio', 'document')),
        metadata JSONB,
        processed_at TIMESTAMP,
        delivery_status VARCHAR(20) DEFAULT 'sent' CHECK (delivery_status IN ('sent', 'delivered', 'read', 'failed')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Products table
    await query(`
      CREATE TABLE IF NOT EXISTS products (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        supplier_id VARCHAR(100) NOT NULL,
        name VARCHAR(255) NOT NULL,
        category VARCHAR(100) NOT NULL CHECK (category IN ('seeds', 'fertilizers', 'pesticides', 'equipment', 'other')),
        description TEXT,
        specifications JSONB,
        price DECIMAL,
        currency VARCHAR(3) DEFAULT 'USD',
        unit_of_measure VARCHAR(50),
        availability_status VARCHAR(20) DEFAULT 'available' CHECK (availability_status IN ('available', 'limited', 'out_of_stock', 'discontinued')),
        regions_available TEXT[],
        images TEXT[],
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Leads table
    await query(`
      CREATE TABLE IF NOT EXISTS leads (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        product_interest UUID REFERENCES products(id),
        intent_score DECIMAL DEFAULT 0 CHECK (intent_score >= 0 AND intent_score <= 1),
        buying_stage VARCHAR(20) DEFAULT 'awareness' CHECK (buying_stage IN ('awareness', 'interest', 'consideration', 'intent', 'purchase', 'loyalty')),
        urgency_score DECIMAL DEFAULT 0 CHECK (urgency_score >= 0 AND urgency_score <= 1),
        assigned_to UUID,
        status VARCHAR(20) DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'qualified', 'proposal', 'negotiation', 'closed_won', 'closed_lost')),
        source VARCHAR(20) DEFAULT 'whatsapp' CHECK (source IN ('whatsapp', 'sms', 'web', 'referral', 'advertising')),
        estimated_value DECIMAL,
        expected_close_date DATE,
        converted_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Analytics events table
    await query(`
      CREATE TABLE IF NOT EXISTS analytics_events (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        event_type VARCHAR(50) NOT NULL,
        user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        session_id VARCHAR(100),
        metadata JSONB,
        ip_address INET,
        user_agent TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // System configuration table
    await query(`
      CREATE TABLE IF NOT EXISTS system_config (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        key VARCHAR(100) UNIQUE NOT NULL,
        value TEXT NOT NULL,
        description TEXT,
        category VARCHAR(50),
        is_encrypted BOOLEAN DEFAULT FALSE,
        updated_by UUID REFERENCES users(id),
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for better performance
    await query('CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone_number)');
    await query('CREATE INDEX IF NOT EXISTS idx_users_location ON users(location_district)');
    await query('CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id)');
    await query('CREATE INDEX IF NOT EXISTS idx_conversations_status ON conversations(status)');
    await query('CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id)');
    await query('CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at)');
    await query('CREATE INDEX IF NOT EXISTS idx_leads_user ON leads(user_id)');
    await query('CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status)');
    await query('CREATE INDEX IF NOT EXISTS idx_leads_score ON leads(intent_score DESC)');
    await query('CREATE INDEX IF NOT EXISTS idx_analytics_user ON analytics_events(user_id)');
    await query('CREATE INDEX IF NOT EXISTS idx_analytics_event_type ON analytics_events(event_type)');
    await query('CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events(created_at)');

    logger.info('✅ Migration 001: Initial schema created successfully');
  },

  down: async (query: any) => {
    // Drop tables in reverse order to handle foreign key constraints
    await query('DROP TABLE IF EXISTS analytics_events');
    await query('DROP TABLE IF EXISTS leads');
    await query('DROP TABLE IF EXISTS messages');
    await query('DROP TABLE IF EXISTS conversations');
    await query('DROP TABLE IF EXISTS user_profiles');
    await query('DROP TABLE IF EXISTS users');
    await query('DROP TABLE IF EXISTS products');
    await query('DROP TABLE IF EXISTS system_config');
    await query('DROP TABLE IF EXISTS migrations');

    logger.info('✅ Migration 001: Initial schema dropped successfully');
  }
};

/**
 * Run all pending migrations
 */
export const runMigrations = async (): Promise<void> => {
  logger.info('🚀 Starting database migrations...');

  // Create migrations table if it doesn't exist
  await createMigrationsTable();

  // Get already executed migrations
  const executedMigrations = await getExecutedMigrations();

  // Define all migrations in order
  const migrations: Migration[] = [
    migration001,
    // Add more migrations here as needed
  ];

  // Run pending migrations
  for (const migration of migrations) {
    if (!executedMigrations.includes(migration.id)) {
      logger.info(`📦 Running migration: ${migration.name}`);

      try {
        await transaction(async (client) => {
          await migration.up(client);
          await client.query('INSERT INTO migrations (id, name) VALUES ($1, $2)', [migration.id, migration.name]);
        });

        logger.info(`✅ Migration completed: ${migration.name}`);
      } catch (error) {
        logger.error(`❌ Migration failed: ${migration.name}`, error);
        throw error;
      }
    } else {
      logger.info(`⏭️  Skipping already executed migration: ${migration.name}`);
    }
  }

  logger.info('🎉 All migrations completed successfully');
};

/**
 * Rollback migrations
 */
export const rollbackMigrations = async (count: number = 1): Promise<void> => {
  logger.info(`🔄 Rolling back last ${count} migration(s)...`);

  const executedMigrations = await getExecutedMigrations();

  if (executedMigrations.length === 0) {
    logger.info('📭 No migrations to rollback');
    return;
  }

  // Get migrations to rollback (in reverse order)
  const migrationsToRollback = executedMigrations.slice(-count);

  for (const migrationId of migrationsToRollback) {
    // Find the migration object (in a real app, you'd load this from files)
    const migration = [migration001].find(m => m.id === migrationId);

    if (!migration) {
      logger.error(`❌ Could not find migration: ${migrationId}`);
      continue;
    }

    logger.info(`📦 Rolling back migration: ${migration.name}`);

    try {
      await transaction(async (client) => {
        await migration.down(client);
        await client.query('DELETE FROM migrations WHERE id = $1', [migrationId]);
      });

      logger.info(`✅ Migration rolled back: ${migration.name}`);
    } catch (error) {
      logger.error(`❌ Migration rollback failed: ${migration.name}`, error);
      throw error;
    }
  }

  logger.info('🎉 Migration rollback completed');
};

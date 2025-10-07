import { query, transaction } from '@/config/database';
import { logger } from '@/utils/logger';

/**
 * Database seeding for AGRIVI AI Engage
 */

interface SeedData {
  table: string;
  data: any[];
}

/**
 * Seed users table with initial admin user
 */
const seedUsers = async (): Promise<void> => {
  const adminUser = {
    phone_number: '263771234567', // Zimbabwe format
    language_preference: 'en',
    location_district: 'Harare',
    subscription_tier: 'enterprise',
    created_at: new Date(),
    updated_at: new Date(),
  };

  await query(
    `INSERT INTO users (phone_number, language_preference, location_district, subscription_tier, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (phone_number) DO NOTHING`,
    [adminUser.phone_number, adminUser.language_preference, adminUser.location_district,
     adminUser.subscription_tier, adminUser.created_at, adminUser.updated_at]
  );

  logger.info('✅ Admin user seeded');
};

/**
 * Seed products table with Zimbabwe agricultural products
 */
const seedProducts = async (): Promise<void> => {
  const products = [
    // SeedCo products
    {
      supplier_id: 'seedco_zw',
      name: 'SC513 Maize Seed',
      category: 'seeds',
      description: 'Early maturing maize variety, drought tolerant, suitable for Zimbabwe conditions',
      specifications: {
        maturity_days: 110,
        yield_potential: '8-10 tons/ha',
        drought_tolerance: 'High',
        disease_resistance: 'Good'
      },
      price: 45.00,
      currency: 'USD',
      unit_of_measure: 'kg',
      availability_status: 'available',
      regions_available: ['Mashonaland', 'Manicaland', 'Masvingo']
    },
    {
      supplier_id: 'seedco_zw',
      name: 'SC719 Maize Seed',
      category: 'seeds',
      description: 'High-yielding maize variety for commercial farmers',
      specifications: {
        maturity_days: 130,
        yield_potential: '12-15 tons/ha',
        drought_tolerance: 'Medium',
        disease_resistance: 'Excellent'
      },
      price: 52.00,
      currency: 'USD',
      unit_of_measure: 'kg',
      availability_status: 'available',
      regions_available: ['Mashonaland', 'Midlands']
    },
    // Complex Holdings fertilizers
    {
      supplier_id: 'complex_holdings',
      name: 'Compound D Fertilizer',
      category: 'fertilizers',
      description: 'Balanced NPK fertilizer for basal application',
      specifications: {
        nitrogen: '7%',
        phosphorus: '14%',
        potassium: '7%',
        application_rate: '300-400 kg/ha'
      },
      price: 35.00,
      currency: 'USD',
      unit_of_measure: '50kg bag',
      availability_status: 'available',
      regions_available: ['All regions']
    },
    {
      supplier_id: 'complex_holdings',
      name: 'Ammonium Nitrate (AN)',
      category: 'fertilizers',
      description: 'Top-dressing fertilizer for maize and other cereals',
      specifications: {
        nitrogen: '34%',
        application_rate: '100-200 kg/ha',
        timing: '4-6 weeks after planting'
      },
      price: 28.00,
      currency: 'USD',
      unit_of_measure: '50kg bag',
      availability_status: 'available',
      regions_available: ['All regions']
    }
  ];

  for (const product of products) {
    await query(
      `INSERT INTO products (supplier_id, name, category, description, specifications, price, currency, unit_of_measure, availability_status, regions_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT DO NOTHING`,
      [product.supplier_id, product.name, product.category, product.description,
       JSON.stringify(product.specifications), product.price, product.currency,
       product.unit_of_measure, product.availability_status, product.regions_available]
    );
  }

  logger.info(`✅ ${products.length} products seeded`);
};

/**
 * Seed system configuration
 */
const seedSystemConfig = async (): Promise<void> => {
  const configItems = [
    {
      key: 'whatsapp_business_number',
      value: '+263771234567',
      description: 'Primary WhatsApp Business phone number',
      category: 'communication'
    },
    {
      key: 'default_language',
      value: 'en',
      description: 'Default language for new users',
      category: 'localization'
    },
    {
      key: 'max_free_messages_per_day',
      value: '10',
      description: 'Daily message limit for free tier users',
      category: 'subscription'
    },
    {
      key: 'lead_scoring_threshold',
      value: '0.7',
      description: 'Minimum score to qualify as a hot lead',
      category: 'sales'
    }
  ];

  for (const config of configItems) {
    await query(
      `INSERT INTO system_config (key, value, description, category)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (key) DO UPDATE SET
         value = EXCLUDED.value,
         description = EXCLUDED.description,
         updated_at = CURRENT_TIMESTAMP`,
      [config.key, config.value, config.description, config.category]
    );
  }

  logger.info(`✅ ${configItems.length} system configuration items seeded`);
};

/**
 * Seed sample knowledge base articles
 */
const seedKnowledgeBase = async (): Promise<void> => {
  const articles = [
    {
      title: 'Maize Planting Guide for Zimbabwe',
      content: 'In Zimbabwe, maize should be planted from October to December depending on the region. Use SC513 for early maturity in drought-prone areas...',
      category: 'crop_management',
      tags: ['maize', 'planting', 'zimbabwe'],
      language: 'en',
      difficulty_level: 'beginner'
    },
    {
      title: 'Fall Armyworm Control Methods',
      content: 'Fall armyworm is a major pest affecting maize crops in Zimbabwe. Early detection and proper pesticide application are crucial...',
      category: 'pest_management',
      tags: ['pests', 'fall_armyworm', 'maize'],
      language: 'en',
      difficulty_level: 'intermediate'
    }
  ];

  for (const article of articles) {
    await query(
      `INSERT INTO knowledge_base (title, content, category, tags, language, difficulty_level)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [article.title, article.content, article.category, article.tags, article.language, article.difficulty_level]
    );
  }

  logger.info(`✅ ${articles.length} knowledge base articles seeded`);
};

/**
 * Main seeding function
 */
export const seedDatabase = async (): Promise<void> => {
  logger.info('🌱 Starting database seeding...');

  try {
    await transaction(async (client) => {
      await seedUsers();
      await seedProducts();
      await seedSystemConfig();
      await seedKnowledgeBase();
    });

    logger.info('🎉 Database seeding completed successfully');
  } catch (error) {
    logger.error('❌ Database seeding failed:', error);
    throw error;
  }
};

/**
 * Clear all data (for development/testing)
 */
export const clearDatabase = async (): Promise<void> => {
  logger.info('🗑️  Clearing database...');

  const tables = [
    'knowledge_base',
    'system_config',
    'analytics_events',
    'leads',
    'products',
    'messages',
    'conversations',
    'user_profiles',
    'users',
    'migrations'
  ];

  try {
    await transaction(async (client) => {
      for (const table of tables) {
        await client.query(`DROP TABLE IF EXISTS ${table} CASCADE`);
      }
    });

    logger.info('✅ Database cleared successfully');
  } catch (error) {
    logger.error('❌ Database clearing failed:', error);
    throw error;
  }
};

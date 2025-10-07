/**
 * Partnership Integration Service for AGRIVI AI Engage
 * Integrates with agricultural suppliers, cooperatives, and service providers
 */

import axios, { AxiosInstance } from 'axios';
import { logger } from '@/utils/logger';

export interface SupplierProduct {
  id: string;
  supplier_id: string;
  supplier_name: string;
  name: string;
  category: 'seeds' | 'fertilizers' | 'pesticides' | 'equipment' | 'services';
  description: string;
  specifications: Record<string, any>;
  price: number;
  currency: string;
  unit_of_measure: string;
  availability_status: 'available' | 'limited' | 'out_of_stock' | 'discontinued';
  regions_available: string[];
  images?: string[];
  lead_time_days?: number;
  minimum_order_quantity?: number;
  supplier_contact?: {
    phone: string;
    email: string;
    whatsapp?: string;
  };
}

export interface CooperativeData {
  id: string;
  name: string;
  district: string;
  member_count: number;
  services: string[];
  contact_person: string;
  phone_number: string;
  email: string;
  crops_supported: string[];
  membership_fee?: number;
  benefits: string[];
}

export interface LeadOpportunity {
  id: string;
  user_id: string;
  supplier_id: string;
  product_interest: string;
  intent_score: number;
  estimated_value: number;
  urgency_score: number;
  contact_attempts: number;
  last_contact_date?: Date;
  status: 'new' | 'contacted' | 'qualified' | 'proposal_sent' | 'negotiating' | 'closed_won' | 'closed_lost';
  notes: string[];
  next_action?: string;
  next_action_date?: Date;
}

export interface PartnershipAnalytics {
  supplier_id: string;
  total_leads: number;
  qualified_leads: number;
  conversion_rate: number;
  total_revenue: number;
  average_deal_size: number;
  response_time_hours: number;
  satisfaction_score: number;
}

class PartnershipIntegrationService {
  private seedcoClient: AxiosInstance;
  private complexHoldingsClient: AxiosInstance;
  private cooperativesClient: AxiosInstance;

  constructor() {
    // SeedCo API integration
    this.seedcoClient = axios.create({
      baseURL: process.env.SEEDCO_API_BASE_URL || 'https://api.seedco.co.zw/v1',
      timeout: 15000,
      headers: {
        'Authorization': `Bearer ${process.env.SEEDCO_API_KEY}`,
        'Content-Type': 'application/json',
        'User-Agent': 'AGRIVI-AI-Engage/1.0',
      },
    });

    // Complex Holdings API integration
    this.complexHoldingsClient = axios.create({
      baseURL: process.env.COMPLEX_HOLDINGS_API_BASE_URL || 'https://api.complexholdings.co.zw/v1',
      timeout: 15000,
      headers: {
        'Authorization': `Bearer ${process.env.COMPLEX_HOLDINGS_API_KEY}`,
        'Content-Type': 'application/json',
        'User-Agent': 'AGRIVI-AI-Engage/1.0',
      },
    });

    // Agricultural Cooperatives API
    this.cooperativesClient = axios.create({
      baseURL: process.env.COOPERATIVES_API_BASE_URL || 'https://api.cooperatives.gov.zw/v1',
      timeout: 15000,
      headers: {
        'Authorization': `Bearer ${process.env.COOPERATIVES_API_KEY}`,
        'Content-Type': 'application/json',
        'User-Agent': 'AGRIVI-AI-Engage/1.0',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // Request and response logging for all partner APIs
    [this.seedcoClient, this.complexHoldingsClient, this.cooperativesClient].forEach(client => {
      client.interceptors.request.use(
        (config) => {
          logger.debug('Partner API Request:', {
            url: config.url,
            baseURL: config.baseURL,
          });
          return config;
        },
        (error) => {
          logger.error('Partner API request error:', error);
          return Promise.reject(error);
        }
      );

      client.interceptors.response.use(
        (response) => {
          logger.debug('Partner API Response:', {
            status: response.status,
            dataSize: JSON.stringify(response.data).length,
          });
          return response;
        },
        (error) => {
          logger.error('Partner API Error:', {
            url: error.config?.url,
            status: error.response?.status,
            data: error.response?.data,
            message: error.message,
          });
          return Promise.reject(error);
        }
      );
    });
  }

  /**
   * Get products from SeedCo
   */
  async getSeedCoProducts(category?: string, region?: string): Promise<SupplierProduct[]> {
    try {
      const response = await this.seedcoClient.get('/products', {
        params: {
          category: category?.toLowerCase(),
          region: region?.toLowerCase(),
          status: 'available',
          limit: 100,
        },
      });

      if (response.data?.success && response.data?.products) {
        return response.data.products.map(this.transformSeedCoProduct);
      }

      // Fallback to mock data
      return this.getMockSeedCoProducts(category, region);
    } catch (error: any) {
      logger.error('SeedCo API call failed:', error);
      return this.getMockSeedCoProducts(category, region);
    }
  }

  /**
   * Get products from Complex Holdings
   */
  async getComplexHoldingsProducts(category?: string, region?: string): Promise<SupplierProduct[]> {
    try {
      const response = await this.complexHoldingsClient.get('/products', {
        params: {
          category: category?.toLowerCase(),
          region: region?.toLowerCase(),
          status: 'available',
          limit: 100,
        },
      });

      if (response.data?.success && response.data?.products) {
        return response.data.products.map(this.transformComplexHoldingsProduct);
      }

      // Fallback to mock data
      return this.getMockComplexHoldingsProducts(category, region);
    } catch (error: any) {
      logger.error('Complex Holdings API call failed:', error);
      return this.getMockComplexHoldingsProducts(category, region);
    }
  }

  /**
   * Get agricultural cooperatives in a district
   */
  async getCooperatives(district?: string): Promise<CooperativeData[]> {
    try {
      const response = await this.cooperativesClient.get('/cooperatives', {
        params: {
          district: district?.toLowerCase(),
          active: true,
          limit: 50,
        },
      });

      if (response.data?.success && response.data?.cooperatives) {
        return response.data.cooperatives.map(this.transformCooperativeData);
      }

      return this.getMockCooperativesData(district);
    } catch (error: any) {
      logger.error('Cooperatives API call failed:', error);
      return this.getMockCooperativesData(district);
    }
  }

  /**
   * Create lead for supplier partnership
   */
  async createSupplierLead(
    userId: string,
    supplierId: string,
    productInterest: string,
    estimatedValue: number,
    notes?: string
  ): Promise<{ success: boolean; lead_id?: string; error?: string }> {
    try {
      // Calculate intent score based on user behavior
      const intentScore = await this.calculateIntentScore(userId, productInterest);

      const leadData = {
        user_id: userId,
        supplier_id: supplierId,
        product_interest: productInterest,
        intent_score: intentScore,
        estimated_value: estimatedValue,
        urgency_score: this.calculateUrgencyScore(productInterest, estimatedValue),
        status: 'new',
        notes: notes || 'Generated from AI conversation',
        created_at: new Date(),
      };

      // In production, this would save to database and notify supplier
      logger.info('Supplier lead created:', leadData);

      return { success: true, lead_id: `lead_${Date.now()}` };
    } catch (error) {
      logger.error('Failed to create supplier lead:', error);
      return { success: false, error: 'Failed to create lead' };
    }
  }

  /**
   * Get partnership analytics for suppliers
   */
  async getPartnershipAnalytics(supplierId?: string): Promise<PartnershipAnalytics[]> {
    try {
      // This would query the leads database and calculate metrics
      // For now, return sample data structure
      return [
        {
          supplier_id: supplierId || 'seedco',
          total_leads: 145,
          qualified_leads: 89,
          conversion_rate: 61.4,
          total_revenue: 125000,
          average_deal_size: 862,
          response_time_hours: 4.2,
          satisfaction_score: 8.7,
        },
      ];
    } catch (error) {
      logger.error('Failed to get partnership analytics:', error);
      return [];
    }
  }

  /**
   * Search for products across all suppliers
   */
  async searchProducts(query: string, category?: string, location?: string): Promise<{
    seedco: SupplierProduct[];
    complex_holdings: SupplierProduct[];
    total_results: number;
  }> {
    try {
      const [seedcoProducts, complexHoldingsProducts] = await Promise.all([
        this.getSeedCoProducts(category, location),
        this.getComplexHoldingsProducts(category, location),
      ]);

      // Filter by search query
      const filteredSeedCo = seedcoProducts.filter(product =>
        product.name.toLowerCase().includes(query.toLowerCase()) ||
        product.description.toLowerCase().includes(query.toLowerCase())
      );

      const filteredComplexHoldings = complexHoldingsProducts.filter(product =>
        product.name.toLowerCase().includes(query.toLowerCase()) ||
        product.description.toLowerCase().includes(query.toLowerCase())
      );

      return {
        seedco: filteredSeedCo,
        complex_holdings: filteredComplexHoldings,
        total_results: filteredSeedCo.length + filteredComplexHoldings.length,
      };
    } catch (error) {
      logger.error('Product search failed:', error);
      return {
        seedco: [],
        complex_holdings: [],
        total_results: 0,
      };
    }
  }

  /**
   * Get recommended products for user based on their profile
   */
  async getRecommendedProducts(userId: string, crop?: string, location?: string): Promise<{
    recommended_products: SupplierProduct[];
    reasoning: string[];
    total_value: number;
  }> {
    try {
      // Get user profile and preferences
      const userProfile = await this.getUserProfile(userId);

      // Get products from suppliers
      const [seedcoProducts, complexHoldingsProducts] = await Promise.all([
        this.getSeedCoProducts('seeds', location),
        this.getComplexHoldingsProducts('fertilizers', location),
      ]);

      // Filter and rank products based on user needs
      const recommendedProducts = this.rankProductsForUser(
        [...seedcoProducts, ...complexHoldingsProducts],
        userProfile,
        crop
      );

      // Generate reasoning
      const reasoning = this.generateRecommendationReasoning(userProfile, crop);

      // Calculate total value
      const totalValue = recommendedProducts.reduce((sum, product) => sum + product.price, 0);

      return {
        recommended_products: recommendedProducts.slice(0, 5), // Top 5 recommendations
        reasoning,
        total_value: totalValue,
      };
    } catch (error) {
      logger.error('Failed to get recommended products:', error);
      return {
        recommended_products: [],
        reasoning: ['Unable to generate recommendations'],
        total_value: 0,
      };
    }
  }

  /**
   * Transform SeedCo product data
   */
  private transformSeedCoProduct(seedcoData: any): SupplierProduct {
    return {
      id: seedcoData.id || seedcoData.product_id,
      supplier_id: 'seedco',
      supplier_name: 'SeedCo Zimbabwe',
      name: seedcoData.name,
      category: seedcoData.category,
      description: seedcoData.description,
      specifications: seedcoData.specifications || {},
      price: seedcoData.price,
      currency: seedcoData.currency || 'USD',
      unit_of_measure: seedcoData.unit_of_measure || 'kg',
      availability_status: seedcoData.availability_status || 'available',
      regions_available: seedcoData.regions_available || ['All regions'],
      images: seedcoData.images,
      lead_time_days: seedcoData.lead_time_days,
      minimum_order_quantity: seedcoData.minimum_order_quantity,
      supplier_contact: {
        phone: '+263 4 1234567',
        email: 'info@seedco.co.zw',
        whatsapp: '+263771234567',
      },
    };
  }

  /**
   * Transform Complex Holdings product data
   */
  private transformComplexHoldingsProduct(chData: any): SupplierProduct {
    return {
      id: chData.id || chData.product_id,
      supplier_id: 'complex_holdings',
      supplier_name: 'Complex Holdings',
      name: chData.name,
      category: chData.category,
      description: chData.description,
      specifications: chData.specifications || {},
      price: chData.price,
      currency: chData.currency || 'USD',
      unit_of_measure: chData.unit_of_measure || '50kg bag',
      availability_status: chData.availability_status || 'available',
      regions_available: chData.regions_available || ['All regions'],
      images: chData.images,
      lead_time_days: chData.lead_time_days,
      minimum_order_quantity: chData.minimum_order_quantity,
      supplier_contact: {
        phone: '+263 4 7654321',
        email: 'sales@complexholdings.co.zw',
        whatsapp: '+263772345678',
      },
    };
  }

  /**
   * Transform cooperative data
   */
  private transformCooperativeData(coopData: any): CooperativeData {
    return {
      id: coopData.id,
      name: coopData.name,
      district: coopData.district,
      member_count: coopData.member_count || 0,
      services: coopData.services || [],
      contact_person: coopData.contact_person,
      phone_number: coopData.phone_number,
      email: coopData.email,
      crops_supported: coopData.crops_supported || [],
      membership_fee: coopData.membership_fee,
      benefits: coopData.benefits || [],
    };
  }

  /**
   * Calculate intent score for lead generation
   */
  private async calculateIntentScore(userId: string, productInterest: string): Promise<number> {
    try {
      // Analyze user's conversation history and behavior
      const query = await import('@/config/database');
      const result = await query.query(`
        SELECT
          COUNT(*) as total_queries,
          COUNT(*) FILTER (WHERE content ILIKE $2) as product_queries,
          COUNT(*) FILTER (WHERE content ILIKE '%price%' OR content ILIKE '%buy%') as purchase_intent
        FROM messages
        WHERE user_id = $1 AND created_at >= CURRENT_DATE - INTERVAL '30 days'
      `, [userId, `%${productInterest}%`]);

      if (result.rows.length === 0) return 0.3; // Low intent if no history

      const row = result.rows[0];
      const totalQueries = parseInt(row.total_queries);
      const productQueries = parseInt(row.product_queries);
      const purchaseIntent = parseInt(row.purchase_intent);

      // Calculate intent score (0-1)
      let score = 0.3; // Base score

      if (totalQueries > 0) {
        score += (productQueries / totalQueries) * 0.4; // Product relevance
        score += (purchaseIntent / totalQueries) * 0.3; // Purchase intent
      }

      return Math.min(1.0, score);
    } catch (error) {
      logger.error('Failed to calculate intent score:', error);
      return 0.3; // Default low intent score
    }
  }

  /**
   * Calculate urgency score based on product and value
   */
  private calculateUrgencyScore(productInterest: string, estimatedValue: number): number {
    let urgency = 0.5; // Base urgency

    // High-value items are more urgent
    if (estimatedValue > 1000) urgency += 0.3;
    else if (estimatedValue > 500) urgency += 0.2;

    // Seasonal products are more urgent
    const currentMonth = new Date().getMonth() + 1;
    if (productInterest.includes('seed') && (currentMonth >= 10 && currentMonth <= 12)) {
      urgency += 0.2; // Planting season
    }

    return Math.min(1.0, urgency);
  }

  /**
   * Get user profile for product recommendations
   */
  private async getUserProfile(userId: string): Promise<any> {
    try {
      const query = await import('@/config/database');
      const result = await query.query(`
        SELECT
          u.*,
          COUNT(m.id) as message_count,
          MAX(m.created_at) as last_message
        FROM users u
        LEFT JOIN messages m ON u.id = m.user_id
        WHERE u.id = $1
        GROUP BY u.id
      `, [userId]);

      return result.rows[0] || null;
    } catch (error) {
      logger.error('Failed to get user profile:', error);
      return null;
    }
  }

  /**
   * Rank products for user based on their profile
   */
  private rankProductsForUser(
    products: SupplierProduct[],
    userProfile: any,
    preferredCrop?: string
  ): SupplierProduct[] {
    return products
      .filter(product => {
        // Filter by user's preferred crop
        if (preferredCrop && !product.name.toLowerCase().includes(preferredCrop.toLowerCase())) {
          return false;
        }

        // Filter by user's location
        if (userProfile?.location_district) {
          const userDistrict = userProfile.location_district.toLowerCase();
          return product.regions_available.some((region: string) =>
            region.toLowerCase().includes(userDistrict) || region === 'All regions'
          );
        }

        return true;
      })
      .sort((a, b) => {
        // Sort by availability, price, and relevance
        if (a.availability_status === 'available' && b.availability_status !== 'available') return -1;
        if (a.availability_status !== 'available' && b.availability_status === 'available') return 1;

        // Lower price first (better value)
        return a.price - b.price;
      });
  }

  /**
   * Generate recommendation reasoning
   */
  private generateRecommendationReasoning(userProfile: any, crop?: string): string[] {
    const reasoning: string[] = [];

    if (crop) {
      reasoning.push(`Based on your interest in ${crop}`);
    }

    if (userProfile?.location_district) {
      reasoning.push(`Optimized for ${userProfile.location_district} conditions`);
    }

    if (userProfile?.crops_grown?.length > 0) {
      reasoning.push(`Complements your existing crops: ${userProfile.crops_grown.join(', ')}`);
    }

    reasoning.push('Competitive pricing from trusted suppliers');
    reasoning.push('Available in your region with fast delivery');

    return reasoning;
  }

  /**
   * Mock SeedCo products for fallback
   */
  private getMockSeedCoProducts(category?: string, region?: string): SupplierProduct[] {
    return [
      {
        id: 'sc513',
        supplier_id: 'seedco',
        supplier_name: 'SeedCo Zimbabwe',
        name: 'SC513 Maize Seed',
        category: 'seeds',
        description: 'Early maturing maize variety, drought tolerant',
        specifications: {
          maturity_days: 110,
          yield_potential: '8-10 tons/ha',
          drought_tolerance: 'High',
        },
        price: 45.00,
        currency: 'USD',
        unit_of_measure: 'kg',
        availability_status: 'available',
        regions_available: ['Mashonaland', 'Manicaland', 'Masvingo'],
        lead_time_days: 3,
        minimum_order_quantity: 10,
        supplier_contact: {
          phone: '+263 4 1234567',
          email: 'info@seedco.co.zw',
          whatsapp: '+263771234567',
        },
      },
      {
        id: 'sc719',
        supplier_id: 'seedco',
        supplier_name: 'SeedCo Zimbabwe',
        name: 'SC719 Maize Seed',
        category: 'seeds',
        description: 'High-yielding maize variety for commercial farmers',
        specifications: {
          maturity_days: 130,
          yield_potential: '12-15 tons/ha',
          drought_tolerance: 'Medium',
        },
        price: 52.00,
        currency: 'USD',
        unit_of_measure: 'kg',
        availability_status: 'available',
        regions_available: ['Mashonaland', 'Midlands'],
        lead_time_days: 5,
        minimum_order_quantity: 5,
        supplier_contact: {
          phone: '+263 4 1234567',
          email: 'info@seedco.co.zw',
          whatsapp: '+263771234567',
        },
      },
    ];
  }

  /**
   * Mock Complex Holdings products for fallback
   */
  private getMockComplexHoldingsProducts(category?: string, region?: string): SupplierProduct[] {
    return [
      {
        id: 'compound_d',
        supplier_id: 'complex_holdings',
        supplier_name: 'Complex Holdings',
        name: 'Compound D Fertilizer',
        category: 'fertilizers',
        description: 'Balanced NPK fertilizer for basal application',
        specifications: {
          nitrogen: '7%',
          phosphorus: '14%',
          potassium: '7%',
          application_rate: '300-400 kg/ha',
        },
        price: 35.00,
        currency: 'USD',
        unit_of_measure: '50kg bag',
        availability_status: 'available',
        regions_available: ['All regions'],
        lead_time_days: 2,
        minimum_order_quantity: 2,
        supplier_contact: {
          phone: '+263 4 7654321',
          email: 'sales@complexholdings.co.zw',
          whatsapp: '+263772345678',
        },
      },
      {
        id: 'ammonium_nitrate',
        supplier_id: 'complex_holdings',
        supplier_name: 'Complex Holdings',
        name: 'Ammonium Nitrate (AN)',
        category: 'fertilizers',
        description: 'Top-dressing fertilizer for maize and cereals',
        specifications: {
          nitrogen: '34%',
          application_rate: '100-200 kg/ha',
        },
        price: 28.00,
        currency: 'USD',
        unit_of_measure: '50kg bag',
        availability_status: 'available',
        regions_available: ['All regions'],
        lead_time_days: 2,
        minimum_order_quantity: 1,
        supplier_contact: {
          phone: '+263 4 7654321',
          email: 'sales@complexholdings.co.zw',
          whatsapp: '+263772345678',
        },
      },
    ];
  }

  /**
   * Mock cooperatives data for fallback
   */
  private getMockCooperativesData(district?: string): CooperativeData[] {
    return [
      {
        id: 'harare_farmers_coop',
        name: 'Harare Farmers Cooperative',
        district: district || 'harare',
        member_count: 245,
        services: ['Input supply', 'Marketing', 'Training', 'Credit'],
        contact_person: 'Mr. Peter Moyo',
        phone_number: '+263771234567',
        email: 'info@hararefarmers.coop',
        crops_supported: ['maize', 'tobacco', 'cotton', 'vegetables'],
        membership_fee: 50,
        benefits: ['Bulk purchasing discounts', 'Market access', 'Technical support'],
      },
    ];
  }

  /**
   * Health check for partner APIs
   */
  async checkPartnerAPIHealth(): Promise<{
    seedco: boolean;
    complex_holdings: boolean;
    cooperatives: boolean;
  }> {
    const health = {
      seedco: false,
      complex_holdings: false,
      cooperatives: false,
    };

    try {
      await this.seedcoClient.get('/health');
      health.seedco = true;
    } catch (error) {
      logger.warn('SeedCo API health check failed');
    }

    try {
      await this.complexHoldingsClient.get('/health');
      health.complex_holdings = true;
    } catch (error) {
      logger.warn('Complex Holdings API health check failed');
    }

    try {
      await this.cooperativesClient.get('/health');
      health.cooperatives = true;
    } catch (error) {
      logger.warn('Cooperatives API health check failed');
    }

    return health;
  }
}

// Export singleton instance
export const partnershipIntegrationService = new PartnershipIntegrationService();
export default PartnershipIntegrationService;

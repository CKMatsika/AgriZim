/**
 * Enhanced AI Service for AGRIVI AI Engage
 * Specialized for Zimbabwean agricultural domain with local knowledge
 */

import { query } from '@/config/database';
import { logger } from '@/utils/logger';

export interface EnhancedAIResponse {
  message: string;
  confidence: number;
  suggestions?: string[];
  actions?: Array<{
    type: string;
    label: string;
    value?: string;
  }>;
  knowledge_base?: Array<{
    title: string;
    excerpt: string;
    relevance: number;
  }>;
  market_data?: {
    crop: string;
    current_price: number;
    trend: 'up' | 'down' | 'stable';
    location: string;
  };
  weather_data?: {
    condition: string;
    temperature: number;
    rainfall_probability: number;
    location: string;
  };
}

export interface UserProfile {
  id: string;
  phone_number: string;
  language_preference: 'en' | 'sn' | 'nd';
  location_district?: string;
  crops_grown?: string[];
  farming_experience?: 'beginner' | 'intermediate' | 'experienced';
}

export interface ConversationContext {
  id: string;
  current_intent?: string;
  entities?: Record<string, any>;
  previous_responses?: string[];
  user_profile?: UserProfile;
}

class EnhancedAIService {
  private agriculturalKnowledge: Map<string, any> = new Map();
  private cropData: Map<string, any> = new Map();
  private districtData: Map<string, any> = new Map();

  constructor() {
    this.initializeAgriculturalKnowledge();
    this.initializeCropData();
    this.initializeDistrictData();
  }

  /**
   * Initialize Zimbabwe-specific agricultural knowledge base
   */
  private initializeAgriculturalKnowledge(): void {
    // Crop-specific knowledge for Zimbabwe
    this.agriculturalKnowledge.set('maize', {
      planting_seasons: ['October', 'November', 'December'],
      varieties: {
        'SC513': { maturity: 110, yield: '8-10 tons/ha', drought_tolerance: 'High' },
        'SC719': { maturity: 130, yield: '12-15 tons/ha', drought_tolerance: 'Medium' },
        'PAN413': { maturity: 105, yield: '7-9 tons/ha', drought_tolerance: 'Medium' }
      },
      fertilizer: {
        basal: 'Compound D (7:14:7) - 300kg/ha',
        top_dressing: 'Ammonium Nitrate (34%) - 150kg/ha',
        timing: '4-6 weeks after planting'
      },
      diseases: ['Gray Leaf Spot', 'Maize Streak Virus', 'Fall Armyworm'],
      irrigation: 'Supplementary irrigation during dry spells'
    });

    this.agriculturalKnowledge.set('tobacco', {
      planting_seasons: ['September', 'October'],
      varieties: {
        'KRK26': { flue_cured: true, yield: '2.5-3.0 tons/ha' },
        'T66': { flue_cured: true, yield: '2.2-2.8 tons/ha' },
        'KM10': { burley: true, yield: '2.0-2.5 tons/ha' }
      },
      fertilizer: {
        basal: 'Compound S (6:23:23) - 400kg/ha',
        top_dressing: 'Potassium Nitrate - 200kg/ha',
        calcium: 'Agricultural lime for pH correction'
      },
      diseases: ['Angular Leaf Spot', 'Frogeye Leaf Spot', 'Tobacco Mosaic Virus'],
      irrigation: 'Critical during first 8 weeks after transplanting'
    });

    this.agriculturalKnowledge.set('cotton', {
      planting_seasons: ['November', 'December'],
      varieties: {
        'SZ9314': { yield: '2.5-3.5 tons/ha', bollworm_resistance: 'Good' },
        'MACIA': { yield: '2.2-3.0 tons/ha', bollworm_resistance: 'Excellent' }
      },
      fertilizer: {
        basal: 'Compound D (7:14:7) - 200kg/ha',
        top_dressing: 'Urea (46%) - 100kg/ha'
      },
      diseases: ['Bacterial Blight', 'Alternaria Leaf Spot', 'Boll Rot'],
      irrigation: 'Essential during flowering and boll formation'
    });

    this.agriculturalKnowledge.set('weather', {
      rainy_season: 'November to March',
      dry_season: 'April to October',
      frost_risk: ['June', 'July'],
      heat_waves: ['October', 'November'],
      cyclone_season: 'January to March'
    });

    this.agriculturalKnowledge.set('market', {
      major_markets: ['Harare', 'Bulawayo', 'Mutare', 'Gweru', 'Masvingo'],
      price_fluctuations: {
        maize: { high_season: 'May-July', low_season: 'Jan-Mar' },
        tobacco: { high_season: 'Apr-Jun', low_season: 'Oct-Dec' },
        cotton: { high_season: 'Jun-Aug', low_season: 'Jan-Mar' }
      }
    });
  }

  /**
   * Initialize crop-specific data
   */
  private initializeCropData(): void {
    // Zimbabwe crop calendar and requirements
    this.cropData.set('maize', {
      water_requirement: '500-800mm per season',
      soil_ph: '5.5-7.0',
      temperature_range: '18-30°C',
      critical_stages: {
        germination: '7-10 days',
        flowering: '45-55 days',
        grain_filling: '75-85 days'
      }
    });

    this.cropData.set('tobacco', {
      water_requirement: '400-600mm per season',
      soil_ph: '5.8-6.5',
      temperature_range: '20-28°C',
      curing_methods: ['Flue-cured', 'Air-cured', 'Sun-cured']
    });
  }

  /**
   * Initialize district-specific agricultural data
   */
  private initializeDistrictData(): void {
    // Zimbabwe agricultural districts data
    this.districtData.set('harare', {
      rainfall: '800-1000mm',
      altitude: '1400-1500m',
      soil_types: ['Red clays', 'Sandy loams'],
      suitable_crops: ['maize', 'vegetables', 'flowers'],
      market_access: 'Excellent'
    });

    this.districtData.set('bulawayo', {
      rainfall: '500-700mm',
      altitude: '1300-1400m',
      soil_types: ['Kalhari sands', 'Black clays'],
      suitable_crops: ['sorghum', 'groundnuts', 'cotton'],
      market_access: 'Good'
    });

    this.districtData.set('masvingo', {
      rainfall: '400-600mm',
      altitude: '1000-1200m',
      soil_types: ['Granitic sands', 'Vertisols'],
      suitable_crops: ['drought_tolerant_maize', 'small_grains'],
      market_access: 'Moderate'
    });

    this.districtData.set('manicaland', {
      rainfall: '1000-1500mm',
      altitude: '800-1800m',
      soil_types: ['Red soils', 'Alluvial soils'],
      suitable_crops: ['tea', 'coffee', 'bananas', 'maize'],
      market_access: 'Good'
    });
  }

  /**
   * Process user message with enhanced agricultural intelligence
   */
  async processMessage(
    message: string,
    context: ConversationContext
  ): Promise<EnhancedAIResponse> {
    try {
      // Normalize and analyze message
      const normalizedMessage = message.toLowerCase().trim();
      const intent = await this.detectIntent(normalizedMessage, context);
      const entities = await this.extractEntities(normalizedMessage, intent);

      // Get user profile for personalized responses
      const userProfile = context.user_profile || await this.getUserProfile(context.id);

      // Generate contextual response
      const response = await this.generateContextualResponse(
        intent,
        entities,
        userProfile,
        context
      );

      return response;
    } catch (error) {
      logger.error('Enhanced AI processing failed:', error);
      return {
        message: "I'm having trouble processing your request right now. Please try again or contact our agricultural support team.",
        confidence: 0.1
      };
    }
  }

  /**
   * Enhanced intent detection with agricultural context
   */
  private async detectIntent(message: string, context: ConversationContext): Promise<string> {
    // Crop-specific queries
    if (message.includes('maize') || message.includes('corn')) return 'maize_query';
    if (message.includes('tobacco')) return 'tobacco_query';
    if (message.includes('cotton')) return 'cotton_query';
    if (message.includes('groundnuts') || message.includes('peanuts')) return 'groundnuts_query';

    // Agricultural activity queries
    if (message.includes('plant') || message.includes('sowing') || message.includes('seed')) return 'planting_query';
    if (message.includes('harvest') || message.includes('reaping')) return 'harvesting_query';
    if (message.includes('fertilizer') || message.includes('manure') || message.includes('npk')) return 'fertilizer_query';
    if (message.includes('pest') || message.includes('disease') || message.includes('problem')) return 'pest_disease_query';
    if (message.includes('water') || message.includes('irrigation') || message.includes('rain')) return 'irrigation_query';

    // Market and business queries
    if (message.includes('price') || message.includes('market') || message.includes('sell')) return 'market_price_query';
    if (message.includes('profit') || message.includes('income') || message.includes('money')) return 'profitability_query';
    if (message.includes('loan') || message.includes('finance') || message.includes('credit')) return 'financing_query';

    // Weather and climate queries
    if (message.includes('weather') || message.includes('rain') || message.includes('forecast')) return 'weather_query';
    if (message.includes('climate') || message.includes('season') || message.includes('drought')) return 'climate_query';

    // Technical and advisory queries
    if (message.includes('variety') || message.includes('breed') || message.includes('type')) return 'variety_recommendation';
    if (message.includes('soil') || message.includes('ph') || message.includes('fertility')) return 'soil_management';
    if (message.includes('equipment') || message.includes('tools') || message.includes('machinery')) return 'equipment_query';

    return 'general_agricultural_query';
  }

  /**
   * Enhanced entity extraction for agricultural terms
   */
  private async extractEntities(message: string, intent: string): Promise<Record<string, any>> {
    const entities: Record<string, any> = {};

    // Extract crop names
    const crops = ['maize', 'tobacco', 'cotton', 'groundnuts', 'soybeans', 'wheat', 'barley', 'sunflower'];
    const mentionedCrops = crops.filter(crop => message.includes(crop));
    if (mentionedCrops.length > 0) {
      entities.crops = mentionedCrops;
    }

    // Extract locations
    const districts = ['harare', 'bulawayo', 'mutare', 'gweru', 'masvingo', 'bindura', 'karoi', 'marondera'];
    const mentionedLocations = districts.filter(district => message.includes(district));
    if (mentionedLocations.length > 0) {
      entities.locations = mentionedLocations;
    }

    // Extract quantities and measurements
    const quantityRegex = /(\d+(?:\.\d+)?)\s*(kg|ha|tons|bags|hectares|acres)/g;
    const quantities = [];
    let match;
    while ((match = quantityRegex.exec(message)) !== null) {
      quantities.push({ value: parseFloat(match[1]), unit: match[2] });
    }
    if (quantities.length > 0) {
      entities.quantities = quantities;
    }

    // Extract time references
    const timeWords = ['today', 'tomorrow', 'week', 'month', 'season', 'october', 'november', 'december', 'january'];
    const mentionedTimes = timeWords.filter(time => message.includes(time));
    if (mentionedTimes.length > 0) {
      entities.times = mentionedTimes;
    }

    // Extract agricultural terms
    const agTerms = ['planting', 'harvesting', 'fertilizer', 'pesticide', 'irrigation', 'yield', 'variety'];
    const mentionedTerms = agTerms.filter(term => message.includes(term));
    if (mentionedTerms.length > 0) {
      entities.agricultural_terms = mentionedTerms;
    }

    return entities;
  }

  /**
   * Generate contextual response with Zimbabwe-specific knowledge
   */
  private async generateContextualResponse(
    intent: string,
    entities: Record<string, any>,
    userProfile: UserProfile,
    context: ConversationContext
  ): Promise<EnhancedAIResponse> {
    const location = entities.locations?.[0] || userProfile.location_district || 'your area';
    const primaryCrop = entities.crops?.[0] || userProfile.crops_grown?.[0];

    switch (intent) {
      case 'maize_query':
        return this.generateMaizeResponse(entities, location, userProfile);

      case 'tobacco_query':
        return this.generateTobaccoResponse(entities, location, userProfile);

      case 'weather_query':
        return this.generateWeatherResponse(entities, location);

      case 'market_price_query':
        return this.generateMarketPriceResponse(entities, location, primaryCrop);

      case 'planting_query':
        return this.generatePlantingResponse(entities, location, primaryCrop);

      case 'fertilizer_query':
        return this.generateFertilizerResponse(entities, location, primaryCrop);

      case 'pest_disease_query':
        return this.generatePestDiseaseResponse(entities, location, primaryCrop);

      case 'variety_recommendation':
        return this.generateVarietyResponse(entities, location, primaryCrop);

      case 'soil_management':
        return this.generateSoilResponse(entities, location);

      default:
        return this.generateGeneralResponse(entities, location, userProfile);
    }
  }

  /**
   * Generate maize-specific response
   */
  private generateMaizeResponse(entities: Record<string, any>, location: string, userProfile: UserProfile): EnhancedAIResponse {
    const knowledge = this.agriculturalKnowledge.get('maize');
    const district = this.districtData.get(location.toLowerCase());

    let message = `🌽 **Maize Farming Advice for ${location}**\n\n`;

    if (district) {
      message += `**Regional Context:** ${district.rainfall} annual rainfall, `;
      message += `${district.soil_types.join(', ')} soils.\n\n`;
    }

    message += `**Recommended Varieties:**\n`;
    Object.entries(knowledge.varieties).forEach(([variety, data]: [string, any]) => {
      message += `• ${variety}: ${data.maturity} days maturity, ${data.yield} yield, ${data.drought_tolerance} drought tolerance\n`;
    });

    message += `\n**Planting Season:** ${knowledge.planting_seasons.join(', ')}\n`;
    message += `**Fertilizer Program:** ${knowledge.fertilizer.basal} (basal), ${knowledge.fertilizer.top_dressing} (top-dressing)\n`;

    if (userProfile.farming_experience === 'beginner') {
      message += `\n💡 **Beginner Tip:** Start with SC513 variety for easier management and good drought tolerance.`;
    }

    return {
      message,
      confidence: 0.9,
      suggestions: [
        'Ask about current market prices',
        'Get weather forecast for your area',
        'Learn about pest management'
      ],
      actions: [
        { type: 'quick_reply', label: 'Market Prices', value: 'maize_prices' },
        { type: 'quick_reply', label: 'Weather Forecast', value: 'maize_weather' },
        { type: 'quick_reply', label: 'Pest Management', value: 'maize_pests' }
      ]
    };
  }

  /**
   * Generate weather response with Zimbabwe context
   */
  private generateWeatherResponse(entities: Record<string, any>, location: string): EnhancedAIResponse {
    const weather = this.agriculturalKnowledge.get('weather');
    const district = this.districtData.get(location.toLowerCase());

    let message = `🌤️ **Weather Information for ${location}**\n\n`;

    if (district) {
      message += `**Climate:** ${district.rainfall} annual rainfall\n`;
      message += `**Current Season:** ${weather.rainy_season} (main growing season)\n`;
      message += `**Risks:** Frost in ${weather.frost_risk.join(', ')}, Heat waves in ${weather.heat_waves.join(', ')}\n`;
    }

    message += `\n**Agricultural Impact:**\n`;
    message += `• Rainy season supports crop growth\n`;
    message += `• Dry season requires irrigation planning\n`;
    message += `• Monitor cyclone season (Jan-Mar) for crop protection\n`;

    return {
      message,
      confidence: 0.85,
      suggestions: [
        'Check rainfall forecast for planting decisions',
        'Plan irrigation for dry spells',
        'Monitor frost risk for early/late crops'
      ]
    };
  }

  /**
   * Generate market price response
   */
  private generateMarketPriceResponse(entities: Record<string, any>, location: string, crop?: string): EnhancedAIResponse {
    const market = this.agriculturalKnowledge.get('market');

    let message = `📊 **Market Information for ${location}**\n\n`;

    if (crop) {
      message += `**${crop.charAt(0).toUpperCase() + crop.slice(1)} Prices:**\n`;
      message += `• Current season: Check Agricultural Marketing Authority (AMA)\n`;
      message += `• Price trends: Higher in ${market.price_fluctuations[crop]?.high_season || 'peak season'}\n`;
      message += `• Market access: ${market.major_markets.join(', ')}\n`;
    } else {
      message += `**Current Market Trends:**\n`;
      message += `• Maize: Seasonal price variations\n`;
      message += `• Tobacco: Auction season Apr-Jun\n`;
      message += `• Cotton: Post-harvest marketing\n`;
    }

    message += `\n💰 **Tips:**\n`;
    message += `• Monitor AMA weekly price updates\n`;
    message += `• Consider contract farming for price stability\n`;
    message += `• Join farmer cooperatives for better market access`;

    return {
      message,
      confidence: 0.8,
      market_data: {
        crop: crop || 'mixed',
        current_price: 0, // Would be fetched from API
        trend: 'stable',
        location
      },
      actions: [
        { type: 'quick_reply', label: 'Check Current Prices', value: 'current_prices' },
        { type: 'quick_reply', label: 'Market Trends', value: 'market_trends' },
        { type: 'quick_reply', label: 'Selling Tips', value: 'selling_tips' }
      ]
    };
  }

  /**
   * Generate planting response
   */
  private generatePlantingResponse(entities: Record<string, any>, location: string, crop?: string): EnhancedAIResponse {
    const cropData = crop ? this.agriculturalKnowledge.get(crop) : null;

    let message = `🌱 **Planting Guide for ${location}**\n\n`;

    if (cropData) {
      message += `**${crop.charAt(0).toUpperCase() + crop.slice(1)} Planting:**\n`;
      message += `• Season: ${cropData.planting_seasons.join(', ')}\n`;
      message += `• Soil requirements: pH ${this.cropData.get(crop)?.soil_ph}\n`;
      message += `• Water needs: ${this.cropData.get(crop)?.water_requirement}\n`;
    } else {
      message += `**General Planting Advice:**\n`;
      message += `• Follow Zimbabwe crop calendar\n`;
      message += `• Consider rainfall patterns\n`;
      message += `• Soil testing before planting\n`;
    }

    message += `\n✅ **Best Practices:**\n`;
    message += `• Use certified seeds\n`;
    message += `• Proper land preparation\n`;
    message += `• Timely planting for optimal yields`;

    return {
      message,
      confidence: 0.85,
      suggestions: [
        'Get seed variety recommendations',
        'Check soil fertility',
        'Plan irrigation system'
      ]
    };
  }

  /**
   * Generate fertilizer response
   */
  private generateFertilizerResponse(entities: Record<string, any>, location: string, crop?: string): EnhancedAIResponse {
    const cropData = crop ? this.agriculturalKnowledge.get(crop) : null;

    let message = `🌿 **Fertilizer Recommendations for ${location}**\n\n`;

    if (cropData && cropData.fertilizer) {
      message += `**${crop.charAt(0).toUpperCase() + crop.slice(1)} Fertilizer Program:**\n`;
      message += `• Basal application: ${cropData.fertilizer.basal}\n`;
      message += `• Top-dressing: ${cropData.fertilizer.top_dressing}\n`;
      message += `• Timing: ${cropData.fertilizer.timing}\n`;
    } else {
      message += `**General Fertilizer Advice:**\n`;
      message += `• Soil test first for accurate recommendations\n`;
      message += `• Use compound fertilizers for basal application\n`;
      message += `• Nitrogen sources for top-dressing\n`;
    }

    message += `\n💡 **Tips:**\n`;
    message += `• Consult AGRITEX for soil-specific advice\n`;
    message += `• Consider organic alternatives\n`;
    message += `• Proper application methods for efficiency`;

    return {
      message,
      confidence: 0.8,
      suggestions: [
        'Get soil testing information',
        'Learn about organic fertilizers',
        'Calculate fertilizer quantities'
      ]
    };
  }

  /**
   * Generate pest and disease response
   */
  private generatePestDiseaseResponse(entities: Record<string, any>, location: string, crop?: string): EnhancedAIResponse {
    const cropData = crop ? this.agriculturalKnowledge.get(crop) : null;

    let message = `🐛 **Pest & Disease Management for ${location}**\n\n`;

    if (cropData && cropData.diseases) {
      message += `**Common ${crop} Problems:**\n`;
      cropData.diseases.forEach((disease: string) => {
        message += `• ${disease}\n`;
      });
    }

    message += `\n**General Management:**\n`;
    message += `• Regular field scouting\n`;
    message += `• Integrated Pest Management (IPM)\n`;
    message += `• Early detection and treatment\n`;
    message += `• Consult Plant Protection Services\n`;

    message += `\n🚨 **Emergency Contacts:**\n`;
    message += `• AGRITEX Extension Officers\n`;
    message += `• Plant Protection Research Institute\n`;
    message += `• Local agricultural cooperatives`;

    return {
      message,
      confidence: 0.75,
      suggestions: [
        'Learn about IPM practices',
        'Get contact information for experts',
        'Upload photos for diagnosis'
      ]
    };
  }

  /**
   * Generate variety recommendation response
   */
  private generateVarietyResponse(entities: Record<string, any>, location: string, crop?: string): EnhancedAIResponse {
    const cropData = crop ? this.agriculturalKnowledge.get(crop) : null;
    const district = this.districtData.get(location.toLowerCase());

    let message = `🌾 **Variety Recommendations for ${location}**\n\n`;

    if (cropData && cropData.varieties) {
      message += `**${crop.charAt(0).toUpperCase() + crop.slice(1)} Varieties:**\n`;

      if (district && district.rainfall.includes('400-600mm')) {
        message += `*(Drought-prone area - recommending drought-tolerant varieties)*\n`;
      }

      Object.entries(cropData.varieties).forEach(([variety, data]: [string, any]) => {
        message += `• **${variety}**: ${data.yield} yield potential`;
        if (data.drought_tolerance) {
          message += `, ${data.drought_tolerance} drought tolerance`;
        }
        message += `\n`;
      });
    }

    message += `\n**Selection Criteria:**\n`;
    message += `• Adaptability to local conditions\n`;
    message += `• Disease resistance\n`;
    message += `• Market demand\n`;
    message += `• Input requirements\n`;

    return {
      message,
      confidence: 0.85,
      suggestions: [
        'Check availability from local suppliers',
        'Compare yields and costs',
        'Consider trial planting'
      ]
    };
  }

  /**
   * Generate soil management response
   */
  private generateSoilResponse(entities: Record<string, any>, location: string): EnhancedAIResponse {
    const district = this.districtData.get(location.toLowerCase());

    let message = `🌍 **Soil Management for ${location}**\n\n`;

    if (district) {
      message += `**Local Soil Types:** ${district.soil_types.join(', ')}\n\n`;
    }

    message += `**General Recommendations:**\n`;
    message += `• Test soil pH and fertility annually\n`;
    message += `• Apply lime to correct acidity\n`;
    message += `• Use organic matter to improve structure\n`;
    message += `• Practice conservation tillage\n`;

    message += `\n🧪 **Soil Testing:**\n`;
    message += `• Contact Chemistry & Soil Research Institute\n`;
    message += `• Local agricultural labs\n`;
    message += `• AGRITEX extension services`;

    return {
      message,
      confidence: 0.8,
      suggestions: [
        'Find soil testing services near you',
        'Learn about soil conservation',
        'Get fertilizer recommendations'
      ]
    };
  }

  /**
   * Generate general agricultural response
   */
  private generateGeneralResponse(entities: Record<string, any>, location: string, userProfile: UserProfile): EnhancedAIResponse {
    let message = `🌾 **Agricultural Information for ${location}**\n\n`;

    message += `**Available Services:**\n`;
    message += `• Crop-specific advice and recommendations\n`;
    message += `• Weather forecasts and agricultural alerts\n`;
    message += `• Market prices and selling tips\n`;
    message += `• Pest and disease identification\n`;
    message += `• Soil management guidance\n`;

    if (userProfile.crops_grown && userProfile.crops_grown.length > 0) {
      message += `\n**Your Crops:** ${userProfile.crops_grown.join(', ')}\n`;
      message += `I can provide specific advice for your farming operations.`;
    } else {
      message += `\n**Getting Started:**\n`;
      message += `Tell me about your crops and farming experience for personalized advice.`;
    }

    return {
      message,
      confidence: 0.6,
      suggestions: [
        'Tell me about your crops',
        'Ask about weather conditions',
        'Check market prices',
        'Get planting advice'
      ],
      actions: [
        { type: 'quick_reply', label: 'Weather', value: 'weather' },
        { type: 'quick_reply', label: 'Market Prices', value: 'prices' },
        { type: 'quick_reply', label: 'Crop Advice', value: 'crops' }
      ]
    };
  }

  /**
   * Get user profile from database
   */
  private async getUserProfile(userId: string): Promise<UserProfile | null> {
    try {
      const result = await query(
        'SELECT id, phone_number, language_preference, location_district, crops_grown, farming_experience FROM users WHERE id = $1',
        [userId]
      );

      if (result.rows.length > 0) {
        return result.rows[0] as UserProfile;
      }

      return null;
    } catch (error) {
      logger.error('Failed to get user profile:', error);
      return null;
    }
  }
}

// Export singleton instance
export const enhancedAIService = new EnhancedAIService();
export default EnhancedAIService;

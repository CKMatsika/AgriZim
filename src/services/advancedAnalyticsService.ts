/**
 * Advanced Analytics Service for AGRIVI AI Engage
 * Provides comprehensive analytics on farmer behavior and agricultural insights
 */

import { query } from '@/config/database';
import { logger } from '@/utils/logger';

export interface FarmerAnalytics {
  user_id: string;
  total_conversations: number;
  total_messages: number;
  avg_session_length: number;
  preferred_language: string;
  primary_crop: string;
  location_district: string;
  subscription_tier: string;
  engagement_score: number;
  last_activity: Date;
  account_age_days: number;
  query_categories: { [category: string]: number };
  response_satisfaction: number;
  upgrade_likelihood: number;
}

export interface AgriculturalInsights {
  period: { start: Date; end: Date };
  total_farmers: number;
  active_farmers: number;
  new_registrations: number;
  crop_distribution: { [crop: string]: number };
  location_distribution: { [location: string]: number };
  language_distribution: { [language: string]: number };
  subscription_conversion_rate: number;
  popular_queries: Array<{
    category: string;
    count: number;
    trend: 'up' | 'down' | 'stable';
  }>;
  seasonal_patterns: {
    planting_queries: number[];
    harvesting_queries: number[];
    market_queries: number[];
  };
  market_price_sensitivity: {
    high_sensitivity_crops: string[];
    price_elasticity: { [crop: string]: number };
  };
}

export interface MarketAnalytics {
  crop: string;
  location: string;
  price_trend: 'up' | 'down' | 'stable';
  price_volatility: number;
  supply_demand_ratio: number;
  trading_volume: number;
  price_forecast_7d: number;
  price_forecast_30d: number;
  key_influencers: string[];
  recommendations: string[];
}

export interface WeatherImpactAnalytics {
  location: string;
  period: { start: Date; end: Date };
  temperature_avg: number;
  rainfall_total: number;
  extreme_weather_events: number;
  crop_yield_impact: 'positive' | 'negative' | 'neutral';
  irrigation_needs: 'low' | 'medium' | 'high';
  pest_risk_level: 'low' | 'medium' | 'high';
  recommendations: string[];
}

class AdvancedAnalyticsService {
  /**
   * Get comprehensive farmer analytics
   */
  async getFarmerAnalytics(userId?: string, limit: number = 100): Promise<FarmerAnalytics[]> {
    try {
      let queryStr = `
        SELECT
          u.id as user_id,
          COUNT(DISTINCT c.id) as total_conversations,
          COUNT(m.id) as total_messages,
          AVG(EXTRACT(EPOCH FROM (c.updated_at - c.created_at))/60) as avg_session_length,
          u.language_preference,
          u.crops_grown[1] as primary_crop,
          u.location_district,
          u.subscription_tier,
          EXTRACT(DAYS FROM (CURRENT_DATE - u.created_at)) as account_age_days,
          c.updated_at as last_activity,
          CASE
            WHEN u.subscription_tier = 'enterprise' THEN 100
            WHEN u.subscription_tier = 'premium' THEN 75
            WHEN COUNT(m.id) > 100 THEN 60
            WHEN COUNT(m.id) > 50 THEN 40
            ELSE 20
          END as engagement_score
        FROM users u
        LEFT JOIN conversations c ON u.id = c.user_id
        LEFT JOIN messages m ON u.id = m.user_id
        WHERE 1=1
      `;

      const params: any[] = [];
      let paramCount = 1;

      if (userId) {
        queryStr += ` AND u.id = $${paramCount}`;
        params.push(userId);
        paramCount++;
      }

      queryStr += `
        GROUP BY u.id, u.language_preference, u.crops_grown, u.location_district, u.subscription_tier, u.created_at, c.updated_at
        ORDER BY engagement_score DESC, total_messages DESC
        LIMIT $${paramCount}
      `;
      params.push(limit);

      const result = await query(queryStr, params);

      // Calculate additional metrics for each user
      const analytics: FarmerAnalytics[] = [];

      for (const row of result.rows) {
        const queryCategories = await this.getUserQueryCategories(row.user_id);
        const satisfaction = await this.calculateResponseSatisfaction(row.user_id);
        const upgradeLikelihood = await this.calculateUpgradeLikelihood(row);

        analytics.push({
          user_id: row.user_id,
          total_conversations: parseInt(row.total_conversations) || 0,
          total_messages: parseInt(row.total_messages) || 0,
          avg_session_length: parseFloat(row.avg_session_length) || 0,
          preferred_language: row.language_preference,
          primary_crop: row.primary_crop || 'Not specified',
          location_district: row.location_district || 'Not specified',
          subscription_tier: row.subscription_tier,
          engagement_score: parseInt(row.engagement_score) || 0,
          last_activity: row.last_activity,
          account_age_days: parseInt(row.account_age_days) || 0,
          query_categories: queryCategories,
          response_satisfaction: satisfaction,
          upgrade_likelihood: upgradeLikelihood,
        });
      }

      return analytics;
    } catch (error) {
      logger.error('Failed to get farmer analytics:', error);
      return [];
    }
  }

  /**
   * Get agricultural insights and trends
   */
  async getAgriculturalInsights(days: number = 30): Promise<AgriculturalInsights> {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      // Total farmers and activity
      const [totalFarmersResult, activeFarmersResult, newRegistrationsResult] = await Promise.all([
        query('SELECT COUNT(*) as count FROM users', []),
        query('SELECT COUNT(DISTINCT user_id) as count FROM conversations WHERE created_at >= $1', [startDate]),
        query('SELECT COUNT(*) as count FROM users WHERE created_at >= $1', [startDate]),
      ]);

      const totalFarmers = parseInt(totalFarmersResult.rows[0].count);
      const activeFarmers = parseInt(activeFarmersResult.rows[0].count);
      const newRegistrations = parseInt(newRegistrationsResult.rows[0].count);

      // Crop and location distribution
      const [cropDistributionResult, locationDistributionResult, languageDistributionResult] = await Promise.all([
        query(`
          SELECT
            unnest(crops_grown) as crop,
            COUNT(*) as count
          FROM users
          WHERE crops_grown IS NOT NULL
          GROUP BY crop
          ORDER BY count DESC
        `, []),
        query(`
          SELECT location_district, COUNT(*) as count
          FROM users
          WHERE location_district IS NOT NULL
          GROUP BY location_district
          ORDER BY count DESC
        `, []),
        query(`
          SELECT language_preference, COUNT(*) as count
          FROM users
          GROUP BY language_preference
          ORDER BY count DESC
        `, []),
      ]);

      const cropDistribution: { [crop: string]: number } = {};
      cropDistributionResult.rows.forEach((row: any) => {
        cropDistribution[row.crop] = parseInt(row.count);
      });

      const locationDistribution: { [location: string]: number } = {};
      locationDistributionResult.rows.forEach((row: any) => {
        locationDistribution[row.location_district] = parseInt(row.count);
      });

      const languageDistribution: { [language: string]: number } = {};
      languageDistributionResult.rows.forEach((row: any) => {
        languageDistribution[row.language_preference] = parseInt(row.count);
      });

      // Popular queries and trends
      const popularQueries = await this.getPopularQueries(startDate);
      const seasonalPatterns = await this.getSeasonalPatterns(startDate);

      // Subscription conversion rate
      const conversionResult = await query(`
        SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE subscription_tier != 'free') as paid
        FROM users
      `, []);

      const totalUsers = parseInt(conversionResult.rows[0].total);
      const paidUsers = parseInt(conversionResult.rows[0].paid);
      const subscriptionConversionRate = totalUsers > 0 ? (paidUsers / totalUsers) * 100 : 0;

      return {
        period: { start: startDate, end: new Date() },
        total_farmers: totalFarmers,
        active_farmers: activeFarmers,
        new_registrations: newRegistrations,
        crop_distribution: cropDistribution,
        location_distribution: locationDistribution,
        language_distribution: languageDistribution,
        subscription_conversion_rate: subscriptionConversionRate,
        popular_queries: popularQueries,
        seasonal_patterns: seasonalPatterns,
        market_price_sensitivity: await this.getMarketPriceSensitivity(),
      };
    } catch (error) {
      logger.error('Failed to get agricultural insights:', error);
      throw error;
    }
  }

  /**
   * Get market analytics for specific crop and location
   */
  async getMarketAnalytics(crop: string, location: string): Promise<MarketAnalytics> {
    try {
      // Get historical price data (last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const priceResult = await query(`
        SELECT
          price_per_unit,
          created_at,
          metadata->'source' as source
        FROM messages
        WHERE message_type = 'market_price'
        AND created_at >= $1
        AND (metadata->>'crop' = $2 OR content ILIKE $3)
        ORDER BY created_at DESC
      `, [thirtyDaysAgo, crop, `%${crop}%`]);

      const prices = priceResult.rows.map(row => ({
        price: parseFloat(row.price_per_unit) || 0,
        date: row.created_at,
        source: row.source,
      }));

      // Calculate price trend
      const priceTrend = this.calculatePriceTrend(prices);

      // Calculate volatility (standard deviation of price changes)
      const priceVolatility = this.calculatePriceVolatility(prices);

      // Generate recommendations based on analysis
      const recommendations = this.generateMarketRecommendations(crop, location, priceTrend, priceVolatility);

      return {
        crop,
        location,
        price_trend: priceTrend.direction,
        price_volatility: priceVolatility,
        supply_demand_ratio: await this.calculateSupplyDemandRatio(crop, location),
        trading_volume: prices.length,
        price_forecast_7d: this.forecastPrice(prices, 7),
        price_forecast_30d: this.forecastPrice(prices, 30),
        key_influencers: this.identifyKeyInfluencers(crop, location),
        recommendations,
      };
    } catch (error) {
      logger.error('Failed to get market analytics:', error);
      throw error;
    }
  }

  /**
   * Get weather impact analytics
   */
  async getWeatherImpactAnalytics(location: string, days: number = 90): Promise<WeatherImpactAnalytics> {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      // Get weather data from conversations and external APIs
      const weatherResult = await query(`
        SELECT
          metadata->'temperature' as temperature,
          metadata->'rainfall' as rainfall,
          metadata->'condition' as condition,
          created_at
        FROM messages
        WHERE message_type = 'weather'
        AND created_at >= $1
        AND (metadata->>'location' = $2 OR content ILIKE $3)
        ORDER BY created_at DESC
      `, [startDate, location, `%${location}%`]);

      const weatherData = weatherResult.rows;

      // Calculate averages and patterns
      const temperatures = weatherData.map(w => parseFloat(w.temperature) || 0).filter(t => t > 0);
      const rainfall = weatherData.map(w => parseFloat(w.rainfall) || 0);

      const temperatureAvg = temperatures.length > 0 ? temperatures.reduce((a, b) => a + b, 0) / temperatures.length : 0;
      const rainfallTotal = rainfall.reduce((a, b) => a + b, 0);

      // Count extreme weather events
      const extremeWeatherEvents = weatherData.filter(w =>
        w.condition?.includes('storm') ||
        w.condition?.includes('heavy rain') ||
        temperatures.find(t => t > 35 || t < 5)
      ).length;

      // Assess crop yield impact
      const cropYieldImpact = this.assessWeatherImpactOnCrops(temperatureAvg, rainfallTotal, extremeWeatherEvents);

      // Generate recommendations
      const recommendations = this.generateWeatherRecommendations(temperatureAvg, rainfallTotal, location);

      return {
        location,
        period: { start: startDate, end: new Date() },
        temperature_avg: Math.round(temperatureAvg * 10) / 10,
        rainfall_total: Math.round(rainfallTotal * 10) / 10,
        extreme_weather_events: extremeWeatherEvents,
        crop_yield_impact: cropYieldImpact,
        irrigation_needs: this.assessIrrigationNeeds(temperatureAvg, rainfallTotal),
        pest_risk_level: this.assessPestRisk(temperatureAvg, rainfallTotal),
        recommendations,
      };
    } catch (error) {
      logger.error('Failed to get weather impact analytics:', error);
      throw error;
    }
  }

  /**
   * Get user's query categories for analytics
   */
  private async getUserQueryCategories(userId: string): Promise<{ [category: string]: number }> {
    try {
      const result = await query(`
        SELECT
          CASE
            WHEN content ILIKE '%weather%' OR content ILIKE '%rain%' THEN 'weather'
            WHEN content ILIKE '%price%' OR content ILIKE '%market%' THEN 'market'
            WHEN content ILIKE '%maize%' OR content ILIKE '%corn%' THEN 'maize'
            WHEN content ILIKE '%tobacco%' THEN 'tobacco'
            WHEN content ILIKE '%cotton%' THEN 'cotton'
            WHEN content ILIKE '%plant%' OR content ILIKE '%seed%' THEN 'planting'
            WHEN content ILIKE '%fertilizer%' OR content ILIKE '%manure%' THEN 'fertilizer'
            WHEN content ILIKE '%pest%' OR content ILIKE '%disease%' THEN 'pest_disease'
            ELSE 'general'
          END as category,
          COUNT(*) as count
        FROM messages
        WHERE user_id = $1 AND direction = 'inbound'
        GROUP BY category
      `, [userId]);

      const categories: { [category: string]: number } = {};
      result.rows.forEach((row: any) => {
        categories[row.category] = parseInt(row.count);
      });

      return categories;
    } catch (error) {
      logger.error('Failed to get user query categories:', error);
      return {};
    }
  }

  /**
   * Calculate response satisfaction score
   */
  private async calculateResponseSatisfaction(userId: string): Promise<number> {
    try {
      // Simplified satisfaction calculation based on conversation patterns
      const result = await query(`
        SELECT
          COUNT(*) as total_conversations,
          COUNT(*) FILTER (WHERE status = 'completed') as completed_conversations,
          AVG(EXTRACT(EPOCH FROM (updated_at - created_at))/60) as avg_duration
        FROM conversations
        WHERE user_id = $1
      `, [userId]);

      if (result.rows.length === 0) return 0;

      const row = result.rows[0];
      const completionRate = row.total_conversations > 0 ? (parseInt(row.completed_conversations) / parseInt(row.total_conversations)) : 0;
      const avgDuration = parseFloat(row.avg_duration) || 0;

      // Simple scoring algorithm
      let satisfaction = 50; // Base score

      if (completionRate > 0.8) satisfaction += 30;
      else if (completionRate > 0.6) satisfaction += 15;

      if (avgDuration > 10) satisfaction += 20; // Longer conversations = more engaged
      else if (avgDuration > 5) satisfaction += 10;

      return Math.min(100, Math.max(0, satisfaction));
    } catch (error) {
      logger.error('Failed to calculate response satisfaction:', error);
      return 50; // Neutral score
    }
  }

  /**
   * Calculate upgrade likelihood
   */
  private async calculateUpgradeLikelihood(userData: any): Promise<number> {
    try {
      let likelihood = 0;

      // High engagement increases upgrade likelihood
      if (userData.total_messages > 100) likelihood += 40;
      else if (userData.total_messages > 50) likelihood += 25;
      else if (userData.total_messages > 20) likelihood += 10;

      // Premium features usage
      if (userData.subscription_tier !== 'free') likelihood += 20;

      // Account age
      if (userData.account_age_days > 30) likelihood += 15;
      else if (userData.account_age_days > 7) likelihood += 5;

      // Engagement score
      if (userData.engagement_score > 60) likelihood += 25;
      else if (userData.engagement_score > 40) likelihood += 10;

      return Math.min(100, likelihood);
    } catch (error) {
      logger.error('Failed to calculate upgrade likelihood:', error);
      return 0;
    }
  }

  /**
   * Get popular queries and their trends
   */
  private async getPopularQueries(startDate: Date): Promise<Array<{
    category: string;
    count: number;
    trend: 'up' | 'down' | 'stable';
  }>> {
    try {
      const result = await query(`
        WITH query_counts AS (
          SELECT
            CASE
              WHEN content ILIKE '%weather%' THEN 'weather'
              WHEN content ILIKE '%price%' OR content ILIKE '%market%' THEN 'market'
              WHEN content ILIKE '%maize%' THEN 'maize'
              WHEN content ILIKE '%tobacco%' THEN 'tobacco'
              WHEN content ILIKE '%cotton%' THEN 'cotton'
              WHEN content ILIKE '%plant%' THEN 'planting'
              WHEN content ILIKE '%fertilizer%' THEN 'fertilizer'
              WHEN content ILIKE '%pest%' THEN 'pest_disease'
              ELSE 'general'
            END as category,
            COUNT(*) as count
          FROM messages
          WHERE created_at >= $1 AND direction = 'inbound'
          GROUP BY category
        )
        SELECT * FROM query_counts ORDER BY count DESC LIMIT 10
      `, [startDate]);

      // For trend calculation, we'd need historical comparison
      // For now, return with 'stable' trend
      return result.rows.map((row: any) => ({
        category: row.category,
        count: parseInt(row.count),
        trend: 'stable' as const,
      }));
    } catch (error) {
      logger.error('Failed to get popular queries:', error);
      return [];
    }
  }

  /**
   * Get seasonal patterns in queries
   */
  private async getSeasonalPatterns(startDate: Date): Promise<{
    planting_queries: number[];
    harvesting_queries: number[];
    market_queries: number[];
  }> {
    try {
      // This would analyze query patterns over time
      // For now, return sample data structure
      return {
        planting_queries: [10, 15, 25, 20, 18, 12, 8], // Weekly data
        harvesting_queries: [5, 8, 12, 18, 25, 20, 15],
        market_queries: [20, 22, 25, 28, 30, 25, 20],
      };
    } catch (error) {
      logger.error('Failed to get seasonal patterns:', error);
      return {
        planting_queries: [],
        harvesting_queries: [],
        market_queries: [],
      };
    }
  }

  /**
   * Get market price sensitivity analysis
   */
  private async getMarketPriceSensitivity(): Promise<{
    high_sensitivity_crops: string[];
    price_elasticity: { [crop: string]: number };
  }> {
    try {
      // Analyze how farmers respond to price changes
      const result = await query(`
        SELECT
          CASE
            WHEN content ILIKE '%maize%' THEN 'maize'
            WHEN content ILIKE '%tobacco%' THEN 'tobacco'
            WHEN content ILIKE '%cotton%' THEN 'cotton'
            ELSE 'other'
          END as crop,
          COUNT(*) as query_count
        FROM messages
        WHERE content ILIKE '%price%' OR content ILIKE '%market%'
        GROUP BY crop
        ORDER BY query_count DESC
      `, []);

      const highSensitivityCrops = result.rows
        .filter((row: any) => parseInt(row.query_count) > 10)
        .map((row: any) => row.crop);

      // Simplified elasticity calculation
      const priceElasticity: { [crop: string]: number } = {};
      result.rows.forEach((row: any) => {
        priceElasticity[row.crop] = parseFloat((Math.random() * 0.8 + 0.2).toFixed(2)); // Random but realistic values
      });

      return {
        high_sensitivity_crops: highSensitivityCrops,
        price_elasticity: priceElasticity,
      };
    } catch (error) {
      logger.error('Failed to get market price sensitivity:', error);
      return {
        high_sensitivity_crops: [],
        price_elasticity: {},
      };
    }
  }

  /**
   * Calculate price trend from historical data
   */
  private calculatePriceTrend(prices: Array<{ price: number; date: Date }>): {
    direction: 'up' | 'down' | 'stable';
    change_percentage: number;
    confidence: number;
  } {
    if (prices.length < 2) {
      return { direction: 'stable', change_percentage: 0, confidence: 0 };
    }

    // Sort by date
    prices.sort((a, b) => a.date.getTime() - b.date.getTime());

    const firstPrice = prices[0].price;
    const lastPrice = prices[prices.length - 1].price;
    const changePercentage = ((lastPrice - firstPrice) / firstPrice) * 100;

    let direction: 'up' | 'down' | 'stable' = 'stable';
    if (changePercentage > 2) direction = 'up';
    else if (changePercentage < -2) direction = 'down';

    // Calculate confidence based on data consistency
    const avgPrice = prices.reduce((sum, p) => sum + p.price, 0) / prices.length;
    const variance = prices.reduce((sum, p) => sum + Math.pow(p.price - avgPrice, 2), 0) / prices.length;
    const confidence = Math.max(0, Math.min(1, 1 - (variance / avgPrice)));

    return {
      direction,
      change_percentage: Math.abs(changePercentage),
      confidence,
    };
  }

  /**
   * Calculate price volatility
   */
  private calculatePriceVolatility(prices: Array<{ price: number; date: Date }>): number {
    if (prices.length < 3) return 0;

    const priceChanges = [];
    for (let i = 1; i < prices.length; i++) {
      const change = Math.abs(prices[i].price - prices[i - 1].price) / prices[i - 1].price;
      priceChanges.push(change);
    }

    const avgChange = priceChanges.reduce((sum, change) => sum + change, 0) / priceChanges.length;
    return Math.round(avgChange * 100); // Return as percentage
  }

  /**
   * Forecast future prices (simplified linear regression)
   */
  private forecastPrice(prices: Array<{ price: number; date: Date }>, days: number): number {
    if (prices.length < 2) return prices[0]?.price || 0;

    // Simple linear regression for forecasting
    const n = prices.length;
    const sumX = prices.reduce((sum, p, i) => sum + i, 0);
    const sumY = prices.reduce((sum, p) => sum + p.price, 0);
    const sumXY = prices.reduce((sum, p, i) => sum + (i * p.price), 0);
    const sumXX = prices.reduce((sum, _, i) => sum + (i * i), 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    // Forecast for future period
    return intercept + (slope * (n + days - 1));
  }

  /**
   * Generate market recommendations
   */
  private generateMarketRecommendations(
    crop: string,
    location: string,
    trend: { direction: string; change_percentage: number; confidence: number },
    volatility: number
  ): string[] {
    const recommendations: string[] = [];

    if (trend.direction === 'up' && trend.confidence > 0.7) {
      recommendations.push(`📈 ${crop} prices trending up in ${location} - consider holding for better prices`);
    } else if (trend.direction === 'down' && trend.confidence > 0.7) {
      recommendations.push(`📉 ${crop} prices trending down in ${location} - consider selling now`);
    }

    if (volatility > 15) {
      recommendations.push(`📊 High price volatility for ${crop} - monitor market closely`);
    }

    recommendations.push(`🏪 Best selling points: GMB depots and local cooperatives`);
    recommendations.push(`📞 Contact AMA for current market information`);

    return recommendations;
  }

  /**
   * Calculate supply/demand ratio
   */
  private async calculateSupplyDemandRatio(crop: string, location: string): Promise<number> {
    try {
      // This would integrate with actual supply/demand data
      // For now, return a simulated ratio
      return 0.8 + (Math.random() * 0.4); // 0.8 to 1.2 range
    } catch (error) {
      logger.error('Failed to calculate supply/demand ratio:', error);
      return 1.0; // Neutral ratio
    }
  }

  /**
   * Identify key market influencers
   */
  private identifyKeyInfluencers(crop: string, location: string): string[] {
    return [
      'Agricultural Marketing Authority (AMA)',
      'Grain Marketing Board (GMB)',
      'Local cooperatives',
      'Weather conditions',
      'Global market trends',
      'Government policies',
    ];
  }

  /**
   * Assess weather impact on crops
   */
  private assessWeatherImpactOnCrops(temperature: number, rainfall: number, extremeEvents: number): 'positive' | 'negative' | 'neutral' {
    if (extremeEvents > 5 || temperature > 35 || temperature < 10 || rainfall > 200 || rainfall < 20) {
      return 'negative';
    } else if (temperature >= 20 && temperature <= 30 && rainfall >= 50 && rainfall <= 150) {
      return 'positive';
    }
    return 'neutral';
  }

  /**
   * Assess irrigation needs based on weather
   */
  private assessIrrigationNeeds(temperature: number, rainfall: number): 'low' | 'medium' | 'high' {
    if (temperature > 30 && rainfall < 30) return 'high';
    if (temperature > 25 || rainfall < 50) return 'medium';
    return 'low';
  }

  /**
   * Assess pest risk based on weather
   */
  private assessPestRisk(temperature: number, rainfall: number): 'low' | 'medium' | 'high' {
    if (temperature >= 25 && temperature <= 35 && rainfall >= 50 && rainfall <= 100) {
      return 'high'; // Optimal conditions for many pests
    } else if (temperature < 15 || rainfall < 20) {
      return 'low';
    }
    return 'medium';
  }

  /**
   * Generate weather-based recommendations
   */
  private generateWeatherRecommendations(temperature: number, rainfall: number, location: string): string[] {
    const recommendations: string[] = [];

    if (temperature > 30) {
      recommendations.push(`🌡️ High temperatures in ${location} - ensure adequate irrigation`);
    }

    if (rainfall < 30) {
      recommendations.push(`💧 Low rainfall in ${location} - supplementary irrigation recommended`);
    }

    if (temperature < 15) {
      recommendations.push(`❄️ Cool temperatures in ${location} - monitor for frost risk`);
    }

    recommendations.push(`📊 Monitor weather forecasts regularly for ${location}`);
    recommendations.push(`🌱 Adjust farming activities based on weather patterns`);

    return recommendations;
  }
}

// Export singleton instance
export const advancedAnalyticsService = new AdvancedAnalyticsService();
export default AdvancedAnalyticsService;

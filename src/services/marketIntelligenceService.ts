/**
 * Market Intelligence Service for AGRIVI AI Engage
 * Integrates with Zimbabwe Agricultural Marketing Authority (AMA) and other market data sources
 */

import axios, { AxiosInstance } from 'axios';
import { logger } from '@/utils/logger';

export interface MarketPrice {
  crop: string;
  variety?: string;
  location: string;
  price_per_unit: number;
  unit: string;
  currency: string;
  date: string;
  source: string;
  trend?: 'up' | 'down' | 'stable';
  volume?: number;
  quality_grade?: string;
}

export interface MarketTrend {
  crop: string;
  location: string;
  period: 'daily' | 'weekly' | 'monthly';
  trend: 'up' | 'down' | 'stable';
  change_percentage: number;
  average_price: number;
  price_range: {
    min: number;
    max: number;
  };
}

export interface MarketAlert {
  id: string;
  crop: string;
  type: 'price_spike' | 'price_drop' | 'supply_shortage' | 'oversupply';
  severity: 'low' | 'medium' | 'high';
  message: string;
  locations: string[];
  date: string;
}

export interface SupplyDemandData {
  crop: string;
  location: string;
  supply_status: 'adequate' | 'short' | 'surplus';
  demand_level: 'low' | 'moderate' | 'high';
  forecast_period: string;
  confidence: number;
}

class MarketIntelligenceService {
  private amaClient: AxiosInstance;
  private gmbClient: AxiosInstance;
  private zimstatClient: AxiosInstance;

  constructor() {
    // Agricultural Marketing Authority (AMA) API
    this.amaClient = axios.create({
      baseURL: 'https://api.ama.co.zw/v1',
      timeout: 10000,
      headers: {
        'Authorization': `Bearer ${process.env.AMA_API_KEY || 'your_ama_api_key'}`,
        'Content-Type': 'application/json',
      },
    });

    // Grain Marketing Board (GMB) API
    this.gmbClient = axios.create({
      baseURL: 'https://api.gmb.co.zw/v1',
      timeout: 10000,
      headers: {
        'Authorization': `Bearer ${process.env.GMB_API_KEY || 'your_gmb_api_key'}`,
        'Content-Type': 'application/json',
      },
    });

    // Zimbabwe National Statistics Agency (ZIMSTAT)
    this.zimstatClient = axios.create({
      baseURL: 'https://api.zimstat.co.zw/v1',
      timeout: 10000,
      headers: {
        'Authorization': `Bearer ${process.env.ZIMSTAT_API_KEY || 'your_zimstat_api_key'}`,
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // Response logging and error handling
    [this.amaClient, this.gmbClient, this.zimstatClient].forEach(client => {
      client.interceptors.response.use(
        (response) => {
          logger.debug('Market API Response:', {
            url: response.config.url,
            status: response.status,
            data: response.data,
          });
          return response;
        },
        (error) => {
          logger.error('Market API Error:', {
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
   * Get current market prices for a specific crop and location
   */
  async getCurrentPrices(crop: string, location?: string): Promise<MarketPrice[]> {
    try {
      const prices: MarketPrice[] = [];

      // Get prices from AMA
      try {
        const amaResponse = await this.amaClient.get('/prices', {
          params: {
            crop: crop.toLowerCase(),
            location: location?.toLowerCase(),
            limit: 10,
          },
        });

        if (amaResponse.data?.data) {
          prices.push(...amaResponse.data.data.map(this.transformAMAPrice));
        }
      } catch (error) {
        logger.warn('AMA API call failed:', error);
      }

      // Get prices from GMB
      try {
        const gmbResponse = await this.gmbClient.get('/market-prices', {
          params: {
            commodity: crop.toLowerCase(),
            district: location?.toLowerCase(),
          },
        });

        if (gmbResponse.data?.prices) {
          prices.push(...gmbResponse.data.prices.map(this.transformGMBPrice));
        }
      } catch (error) {
        logger.warn('GMB API call failed:', error);
      }

      // Remove duplicates and sort by date
      const uniquePrices = this.deduplicatePrices(prices);
      return uniquePrices.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    } catch (error) {
      logger.error('Failed to get current prices:', error);
      return [];
    }
  }

  /**
   * Get market trends for analysis
   */
  async getMarketTrends(crop: string, location?: string, period: 'daily' | 'weekly' | 'monthly' = 'weekly'): Promise<MarketTrend[]> {
    try {
      const trends: MarketTrend[] = [];

      // Get trends from AMA
      try {
        const amaResponse = await this.amaClient.get('/trends', {
          params: {
            crop: crop.toLowerCase(),
            location: location?.toLowerCase(),
            period,
          },
        });

        if (amaResponse.data?.trends) {
          trends.push(...amaResponse.data.trends.map(this.transformAMATrend));
        }
      } catch (error) {
        logger.warn('AMA trends API call failed:', error);
      }

      return trends;
    } catch (error) {
      logger.error('Failed to get market trends:', error);
      return [];
    }
  }

  /**
   * Get supply and demand information
   */
  async getSupplyDemand(crop: string, location?: string): Promise<SupplyDemandData[]> {
    try {
      const supplyData: SupplyDemandData[] = [];

      // Get supply data from ZIMSTAT
      try {
        const zimstatResponse = await this.zimstatClient.get('/agricultural-production', {
          params: {
            crop: crop.toLowerCase(),
            district: location?.toLowerCase(),
          },
        });

        if (zimstatResponse.data?.supply) {
          supplyData.push(...zimstatResponse.data.supply.map(this.transformZIMSTATSupply));
        }
      } catch (error) {
        logger.warn('ZIMSTAT API call failed:', error);
      }

      return supplyData;
    } catch (error) {
      logger.error('Failed to get supply/demand data:', error);
      return [];
    }
  }

  /**
   * Get market alerts and notifications
   */
  async getMarketAlerts(crop?: string, location?: string): Promise<MarketAlert[]> {
    try {
      const alerts: MarketAlert[] = [];

      // Get alerts from AMA
      try {
        const amaResponse = await this.amaClient.get('/alerts', {
          params: {
            crop: crop?.toLowerCase(),
            location: location?.toLowerCase(),
          },
        });

        if (amaResponse.data?.alerts) {
          alerts.push(...amaResponse.data.alerts.map(this.transformAMAAlert));
        }
      } catch (error) {
        logger.warn('AMA alerts API call failed:', error);
      }

      return alerts;
    } catch (error) {
      logger.error('Failed to get market alerts:', error);
      return [];
    }
  }

  /**
   * Analyze market data and provide insights
   */
  async analyzeMarket(crop: string, location: string): Promise<{
    current_prices: MarketPrice[];
    trends: MarketTrend[];
    supply_demand: SupplyDemandData[];
    alerts: MarketAlert[];
    insights: string[];
    recommendations: string[];
  }> {
    try {
      // Get all market data
      const [currentPrices, trends, supplyDemand, alerts] = await Promise.all([
        this.getCurrentPrices(crop, location),
        this.getMarketTrends(crop, location),
        this.getSupplyDemand(crop, location),
        this.getMarketAlerts(crop, location),
      ]);

      // Generate insights
      const insights = this.generateMarketInsights(currentPrices, trends, supplyDemand);

      // Generate recommendations
      const recommendations = this.generateMarketRecommendations(crop, location, currentPrices, trends);

      return {
        current_prices: currentPrices,
        trends,
        supply_demand: supplyDemand,
        alerts,
        insights,
        recommendations,
      };
    } catch (error) {
      logger.error('Market analysis failed:', error);
      throw error;
    }
  }

  /**
   * Transform AMA price data to standard format
   */
  private transformAMAPrice(amaPrice: any): MarketPrice {
    return {
      crop: amaPrice.commodity,
      variety: amaPrice.variety,
      location: amaPrice.district,
      price_per_unit: amaPrice.price_per_ton || amaPrice.price_per_kg,
      unit: amaPrice.unit || 'ton',
      currency: amaPrice.currency || 'USD',
      date: amaPrice.date,
      source: 'AMA',
      trend: amaPrice.trend,
      volume: amaPrice.volume,
      quality_grade: amaPrice.grade,
    };
  }

  /**
   * Transform GMB price data to standard format
   */
  private transformGMBPrice(gmbPrice: any): MarketPrice {
    return {
      crop: gmbPrice.commodity,
      location: gmbPrice.location,
      price_per_unit: gmbPrice.price,
      unit: gmbPrice.unit,
      currency: gmbPrice.currency || 'ZWL',
      date: gmbPrice.date,
      source: 'GMB',
      trend: gmbPrice.trend,
    };
  }

  /**
   * Transform AMA trend data
   */
  private transformAMATrend(amaTrend: any): MarketTrend {
    return {
      crop: amaTrend.commodity,
      location: amaTrend.location,
      period: amaTrend.period,
      trend: amaTrend.direction,
      change_percentage: amaTrend.change_percent,
      average_price: amaTrend.average_price,
      price_range: amaTrend.price_range,
    };
  }

  /**
   * Transform ZIMSTAT supply data
   */
  private transformZIMSTATSupply(zimstatSupply: any): SupplyDemandData {
    return {
      crop: zimstatSupply.commodity,
      location: zimstatSupply.district,
      supply_status: zimstatSupply.supply_level,
      demand_level: zimstatSupply.demand_level,
      forecast_period: zimstatSupply.forecast_period,
      confidence: zimstatSupply.confidence,
    };
  }

  /**
   * Transform AMA alert data
   */
  private transformAMAAlert(amaAlert: any): MarketAlert {
    return {
      id: amaAlert.id,
      crop: amaAlert.commodity,
      type: amaAlert.alert_type,
      severity: amaAlert.severity,
      message: amaAlert.message,
      locations: amaAlert.affected_districts,
      date: amaAlert.date,
    };
  }

  /**
   * Remove duplicate prices based on crop, location, and date
   */
  private deduplicatePrices(prices: MarketPrice[]): MarketPrice[] {
    const seen = new Set<string>();
    return prices.filter(price => {
      const key = `${price.crop}-${price.location}-${price.date}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }

  /**
   * Generate market insights from data
   */
  private generateMarketInsights(prices: MarketPrice[], trends: MarketTrend[], supplyDemand: SupplyDemandData[]): string[] {
    const insights: string[] = [];

    // Price trend insights
    if (trends.length > 0) {
      const latestTrend = trends[0];
      if (latestTrend.trend === 'up') {
        insights.push(`📈 ${latestTrend.crop} prices are trending upward by ${latestTrend.change_percentage}% in ${latestTrend.location}`);
      } else if (latestTrend.trend === 'down') {
        insights.push(`📉 ${latestTrend.crop} prices are trending downward by ${Math.abs(latestTrend.change_percentage)}% in ${latestTrend.location}`);
      }
    }

    // Supply/demand insights
    if (supplyDemand.length > 0) {
      const latestSupply = supplyDemand[0];
      if (latestSupply.supply_status === 'short') {
        insights.push(`⚠️ ${latestSupply.crop} supply is short in ${latestSupply.location} - expect price increases`);
      } else if (latestSupply.supply_status === 'surplus') {
        insights.push(`📦 ${latestSupply.crop} surplus in ${latestSupply.location} - good time to buy`);
      }
    }

    // Price volatility insights
    if (prices.length >= 3) {
      const recentPrices = prices.slice(0, 3);
      const priceRange = Math.max(...recentPrices.map(p => p.price_per_unit)) - Math.min(...recentPrices.map(p => p.price_per_unit));
      const avgPrice = recentPrices.reduce((sum, p) => sum + p.price_per_unit, 0) / recentPrices.length;

      if (priceRange / avgPrice > 0.2) {
        insights.push(`📊 ${recentPrices[0].crop} prices are volatile in ${recentPrices[0].location} - monitor closely`);
      }
    }

    return insights;
  }

  /**
   * Generate market recommendations
   */
  private generateMarketRecommendations(
    crop: string,
    location: string,
    prices: MarketPrice[],
    trends: MarketTrend[]
  ): string[] {
    const recommendations: string[] = [];

    if (prices.length === 0) {
      recommendations.push(`No current price data available for ${crop} in ${location}. Check with local markets or AMA offices.`);
      return recommendations;
    }

    const latestPrice = prices[0];
    const latestTrend = trends.find(t => t.location === location);

    // Trend-based recommendations
    if (latestTrend?.trend === 'up') {
      recommendations.push(`📈 Prices are rising - consider selling now if you have ${crop} ready for market`);
    } else if (latestTrend?.trend === 'down') {
      recommendations.push(`📉 Prices are falling - consider holding ${crop} or waiting for better prices`);
    }

    // Price-based recommendations
    if (latestPrice.price_per_unit > 0) {
      recommendations.push(`💰 Current ${crop} price: ${latestPrice.currency} ${latestPrice.price_per_unit} per ${latestPrice.unit}`);
    }

    // General recommendations
    recommendations.push(`🏪 Sell at: ${latestPrice.location} Grain Marketing Board or local cooperatives`);
    recommendations.push(`📞 Contact: Local AMA office for current market information`);
    recommendations.push(`📊 Monitor: Weekly price updates from AMA and GMB`);

    return recommendations;
  }

  /**
   * Get historical price data for analysis
   */
  async getHistoricalPrices(crop: string, location: string, days: number = 30): Promise<MarketPrice[]> {
    try {
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      // This would typically call historical data APIs
      // For now, return mock data structure
      return [];
    } catch (error) {
      logger.error('Failed to get historical prices:', error);
      return [];
    }
  }

  /**
   * Predict future prices based on trends
   */
  async predictPrices(crop: string, location: string, days: number = 7): Promise<{
    crop: string;
    location: string;
    predictions: Array<{
      date: string;
      predicted_price: number;
      confidence: number;
    }>;
  }> {
    try {
      // Get historical data and trends
      const [historicalPrices, trends] = await Promise.all([
        this.getHistoricalPrices(crop, location, 30),
        this.getMarketTrends(crop, location, 'daily'),
      ]);

      // Simple trend-based prediction (in production, use ML models)
      const latestTrend = trends[0];
      const predictions = [];

      for (let i = 1; i <= days; i++) {
        const date = new Date();
        date.setDate(date.getDate() + i);

        let predictedPrice = 0;
        let confidence = 0.5;

        if (latestTrend) {
          // Simple linear extrapolation
          const changePerDay = latestTrend.change_percentage / 100 / 7; // Weekly change to daily
          predictedPrice = latestTrend.average_price * (1 + (changePerDay * i));

          if (latestTrend.trend === 'stable') {
            confidence = 0.7;
          } else {
            confidence = 0.6;
          }
        }

        predictions.push({
          date: date.toISOString().split('T')[0],
          predicted_price: predictedPrice,
          confidence,
        });
      }

      return {
        crop,
        location,
        predictions,
      };
    } catch (error) {
      logger.error('Price prediction failed:', error);
      throw error;
    }
  }
}

// Export singleton instance
export const marketIntelligenceService = new MarketIntelligenceService();
export default MarketIntelligenceService;

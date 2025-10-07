/**
 * External API Integration Service for AGRIVI AI Engage
 * Connects to Zimbabwe government APIs and agricultural data sources
 */

import axios, { AxiosInstance } from 'axios';
import { logger } from '@/utils/logger';

export interface AMAData {
  commodity: string;
  district: string;
  price_per_ton: number;
  price_per_kg: number;
  currency: string;
  date: string;
  source: 'AMA';
  grade?: string;
  volume?: number;
}

export interface MSDWeatherData {
  station_id: string;
  station_name: string;
  district: string;
  temperature: number;
  humidity: number;
  wind_speed: number;
  wind_direction: string;
  rainfall_24h: number;
  rainfall_7d: number;
  timestamp: string;
  forecast_24h?: {
    temperature_max: number;
    temperature_min: number;
    rainfall_probability: number;
    condition: string;
  };
}

export interface GMBData {
  commodity: string;
  location: string;
  buying_price: number;
  selling_price: number;
  currency: string;
  date: string;
  source: 'GMB';
  available_volume?: number;
  moisture_content?: number;
}

export interface AGRITEXData {
  extension_officer: string;
  district: string;
  phone_number: string;
  email: string;
  specialization: string[];
  languages: string[];
}

export interface ZIMSTATData {
  indicator: string;
  district: string;
  value: number;
  unit: string;
  year: number;
  source: 'ZIMSTAT';
}

class ExternalAPIIntegrationService {
  private amaClient: AxiosInstance;
  private msdClient: AxiosInstance;
  private gmbClient: AxiosInstance;
  private agritexClient: AxiosInstance;
  private zimstatClient: AxiosInstance;

  constructor() {
    // Agricultural Marketing Authority (AMA) API
    this.amaClient = axios.create({
      baseURL: process.env.AMA_API_BASE_URL || 'https://api.ama.co.zw/v1',
      timeout: 15000,
      headers: {
        'Authorization': `Bearer ${process.env.AMA_API_KEY}`,
        'Content-Type': 'application/json',
        'User-Agent': 'AGRIVI-AI-Engage/1.0',
      },
    });

    // Meteorological Services Department (MSD) API
    this.msdClient = axios.create({
      baseURL: process.env.MSD_API_BASE_URL || 'https://api.msd.gov.zw/v1',
      timeout: 15000,
      headers: {
        'Authorization': `Bearer ${process.env.MSD_API_KEY}`,
        'Content-Type': 'application/json',
        'User-Agent': 'AGRIVI-AI-Engage/1.0',
      },
    });

    // Grain Marketing Board (GMB) API
    this.gmbClient = axios.create({
      baseURL: process.env.GMB_API_BASE_URL || 'https://api.gmb.co.zw/v1',
      timeout: 15000,
      headers: {
        'Authorization': `Bearer ${process.env.GMB_API_KEY}`,
        'Content-Type': 'application/json',
        'User-Agent': 'AGRIVI-AI-Engage/1.0',
      },
    });

    // AGRITEX (Agricultural Technical and Extension Services) API
    this.agritexClient = axios.create({
      baseURL: process.env.AGRITEX_API_BASE_URL || 'https://api.agritex.gov.zw/v1',
      timeout: 15000,
      headers: {
        'Authorization': `Bearer ${process.env.AGRITEX_API_KEY}`,
        'Content-Type': 'application/json',
        'User-Agent': 'AGRIVI-AI-Engage/1.0',
      },
    });

    // Zimbabwe National Statistics Agency (ZIMSTAT) API
    this.zimstatClient = axios.create({
      baseURL: process.env.ZIMSTAT_API_BASE_URL || 'https://api.zimstat.co.zw/v1',
      timeout: 15000,
      headers: {
        'Authorization': `Bearer ${process.env.ZIMSTAT_API_KEY}`,
        'Content-Type': 'application/json',
        'User-Agent': 'AGRIVI-AI-Engage/1.0',
      },
    });

    this.setupInterceptors();
    this.setupFallbackMechanisms();
  }

  private setupInterceptors(): void {
    // Request logging
    [this.amaClient, this.msdClient, this.gmbClient, this.agritexClient, this.zimstatClient].forEach(client => {
      client.interceptors.request.use(
        (config) => {
          logger.debug('External API Request:', {
            url: config.url,
            method: config.method,
            baseURL: config.baseURL,
          });
          return config;
        },
        (error) => {
          logger.error('Request interceptor error:', error);
          return Promise.reject(error);
        }
      );

      // Response logging and error handling
      client.interceptors.response.use(
        (response) => {
          logger.debug('External API Response:', {
            url: response.config.url,
            status: response.status,
            dataSize: JSON.stringify(response.data).length,
          });
          return response;
        },
        (error) => {
          logger.error('External API Error:', {
            url: error.config?.url,
            status: error.response?.status,
            data: error.response?.data,
            message: error.message,
          });

          // Return structured error for graceful handling
          return Promise.reject({
            service: this.getServiceName(error.config?.baseURL || ''),
            error: error.response?.data || error.message,
            status: error.response?.status || 500,
          });
        }
      );
    });
  }

  private setupFallbackMechanisms(): void {
    // Implement circuit breaker pattern for resilient API calls
    this.amaClient.defaults.adapter = this.createCircuitBreakerAdapter('AMA');
    this.msdClient.defaults.adapter = this.createCircuitBreakerAdapter('MSD');
    this.gmbClient.defaults.adapter = this.createCircuitBreakerAdapter('GMB');
  }

  private createCircuitBreakerAdapter(serviceName: string): any {
    const failures: number[] = [];
    const maxFailures = 5;
    const resetTimeout = 60000; // 1 minute

    return (config: any) => {
      const now = Date.now();

      // Remove old failures outside the window
      failures.splice(0, failures.length, ...failures.filter(f => now - f < resetTimeout));

      // Check if circuit is open
      if (failures.length >= maxFailures) {
        logger.warn(`Circuit breaker OPEN for ${serviceName}`);
        return Promise.reject({
          service: serviceName,
          error: 'Circuit breaker open - service temporarily unavailable',
          status: 503,
        });
      }

      // Make the actual request
      return axios.defaults.adapter!(config).catch((error: any) => {
        failures.push(now);
        logger.warn(`API failure recorded for ${serviceName}:`, error.message);
        throw error;
      });
    };
  }

  private getServiceName(baseURL: string): string {
    if (baseURL.includes('ama.co.zw')) return 'AMA';
    if (baseURL.includes('msd.gov.zw')) return 'MSD';
    if (baseURL.includes('gmb.co.zw')) return 'GMB';
    if (baseURL.includes('agritex.gov.zw')) return 'AGRITEX';
    if (baseURL.includes('zimstat.co.zw')) return 'ZIMSTAT';
    return 'Unknown';
  }

  /**
   * Get real-time market prices from AMA
   */
  async getAMAMarketPrices(commodity?: string, district?: string): Promise<AMAData[]> {
    try {
      const response = await this.amaClient.get('/market-prices', {
        params: {
          commodity: commodity?.toLowerCase(),
          district: district?.toLowerCase(),
          limit: 50,
          sort: 'date_desc',
        },
      });

      if (response.data?.success && response.data?.data) {
        return response.data.data.map(this.transformAMAData);
      }

      // Fallback to mock data if API fails
      return this.getMockAMAData(commodity, district);
    } catch (error: any) {
      logger.error('AMA API call failed:', error);
      return this.getMockAMAData(commodity, district);
    }
  }

  /**
   * Get weather data from MSD
   */
  async getMSDWeatherData(district?: string, stationId?: string): Promise<MSDWeatherData[]> {
    try {
      const params: any = {
        district: district?.toLowerCase(),
        limit: 20,
      };

      if (stationId) {
        params.station_id = stationId;
      }

      const response = await this.msdClient.get('/weather/stations', { params });

      if (response.data?.success && response.data?.data) {
        return response.data.data.map(this.transformMSDData);
      }

      // Fallback to mock data
      return this.getMockMSDData(district);
    } catch (error: any) {
      logger.error('MSD API call failed:', error);
      return this.getMockMSDData(district);
    }
  }

  /**
   * Get grain prices from GMB
   */
  async getGMBGrainPrices(commodity?: string, location?: string): Promise<GMBData[]> {
    try {
      const response = await this.gmbClient.get('/grain-prices', {
        params: {
          commodity: commodity?.toLowerCase(),
          location: location?.toLowerCase(),
          include_forecast: true,
        },
      });

      if (response.data?.success && response.data?.data) {
        return response.data.data.map(this.transformGMBData);
      }

      // Fallback to mock data
      return this.getMockGMBData(commodity, location);
    } catch (error: any) {
      logger.error('GMB API call failed:', error);
      return this.getMockGMBData(commodity, location);
    }
  }

  /**
   * Get AGRITEX extension officers data
   */
  async getAGRITEXOfficers(district?: string): Promise<AGRITEXData[]> {
    try {
      const response = await this.agritexClient.get('/extension-officers', {
        params: {
          district: district?.toLowerCase(),
          active: true,
        },
      });

      if (response.data?.success && response.data?.data) {
        return response.data.data.map(this.transformAGRITEXData);
      }

      return this.getMockAGRITEXData(district);
    } catch (error: any) {
      logger.error('AGRITEX API call failed:', error);
      return this.getMockAGRITEXData(district);
    }
  }

  /**
   * Get agricultural statistics from ZIMSTAT
   */
  async getZIMSTATAgriculturalStats(indicator?: string, district?: string): Promise<ZIMSTATData[]> {
    try {
      const response = await this.zimstatClient.get('/agricultural-statistics', {
        params: {
          indicator: indicator?.toLowerCase(),
          district: district?.toLowerCase(),
          year: new Date().getFullYear(),
        },
      });

      if (response.data?.success && response.data?.data) {
        return response.data.data.map(this.transformZIMSTATData);
      }

      return this.getMockZIMSTATData(indicator, district);
    } catch (error: any) {
      logger.error('ZIMSTAT API call failed:', error);
      return this.getMockZIMSTATData(indicator, district);
    }
  }

  /**
   * Get comprehensive market intelligence
   */
  async getComprehensiveMarketData(crop: string, location: string): Promise<{
    ama_prices: AMAData[];
    gmb_prices: GMBData[];
    trends: any[];
    statistics: ZIMSTATData[];
    insights: string[];
  }> {
    try {
      const [amaPrices, gmbPrices, statistics] = await Promise.all([
        this.getAMAMarketPrices(crop, location),
        this.getGMBGrainPrices(crop, location),
        this.getZIMSTATAgriculturalStats(crop, location),
      ]);

      // Generate insights from the data
      const insights = this.generateMarketInsights(amaPrices, gmbPrices, statistics);

      return {
        ama_prices: amaPrices,
        gmb_prices: gmbPrices,
        trends: [], // Would be calculated from historical data
        statistics,
        insights,
      };
    } catch (error) {
      logger.error('Comprehensive market data fetch failed:', error);
      throw error;
    }
  }

  /**
   * Transform AMA API response to standard format
   */
  private transformAMAData(amaData: any): AMAData {
    return {
      commodity: amaData.commodity || amaData.crop,
      district: amaData.district,
      price_per_ton: amaData.price_per_ton || amaData.price_ton,
      price_per_kg: amaData.price_per_kg || (amaData.price_per_ton ? amaData.price_per_ton / 1000 : 0),
      currency: amaData.currency || 'USD',
      date: amaData.date || amaData.timestamp,
      source: 'AMA',
      grade: amaData.grade,
      volume: amaData.volume,
    };
  }

  /**
   * Transform MSD API response to standard format
   */
  private transformMSDData(msdData: any): MSDWeatherData {
    return {
      station_id: msdData.station_id,
      station_name: msdData.station_name,
      district: msdData.district,
      temperature: msdData.temperature,
      humidity: msdData.humidity,
      wind_speed: msdData.wind_speed,
      wind_direction: msdData.wind_direction,
      rainfall_24h: msdData.rainfall_24h || 0,
      rainfall_7d: msdData.rainfall_7d || 0,
      timestamp: msdData.timestamp,
      forecast_24h: msdData.forecast_24h,
    };
  }

  /**
   * Transform GMB API response to standard format
   */
  private transformGMBData(gmbData: any): GMBData {
    return {
      commodity: gmbData.commodity,
      location: gmbData.location,
      buying_price: gmbData.buying_price,
      selling_price: gmbData.selling_price || gmbData.buying_price * 1.1, // 10% markup if not provided
      currency: gmbData.currency || 'ZWL',
      date: gmbData.date,
      source: 'GMB',
      available_volume: gmbData.available_volume,
      moisture_content: gmbData.moisture_content,
    };
  }

  /**
   * Transform AGRITEX API response to standard format
   */
  private transformAGRITEXData(agritexData: any): AGRITEXData {
    return {
      extension_officer: agritexData.name,
      district: agritexData.district,
      phone_number: agritexData.phone,
      email: agritexData.email,
      specialization: agritexData.specialization || [],
      languages: agritexData.languages || ['en'],
    };
  }

  /**
   * Transform ZIMSTAT API response to standard format
   */
  private transformZIMSTATData(zimstatData: any): ZIMSTATData {
    return {
      indicator: zimstatData.indicator,
      district: zimstatData.district,
      value: zimstatData.value,
      unit: zimstatData.unit,
      year: zimstatData.year,
      source: 'ZIMSTAT',
    };
  }

  /**
   * Generate market insights from collected data
   */
  private generateMarketInsights(amaPrices: AMAData[], gmbPrices: GMBData[], statistics: ZIMSTATData[]): string[] {
    const insights: string[] = [];

    // Price trend analysis
    if (amaPrices.length >= 2) {
      const latest = amaPrices[0];
      const previous = amaPrices[1];
      const priceChange = ((latest.price_per_ton - previous.price_per_ton) / previous.price_per_ton) * 100;

      if (priceChange > 5) {
        insights.push(`📈 ${latest.commodity} prices up ${priceChange.toFixed(1)}% in ${latest.district}`);
      } else if (priceChange < -5) {
        insights.push(`📉 ${latest.commodity} prices down ${Math.abs(priceChange).toFixed(1)}% in ${latest.district}`);
      }
    }

    // Supply availability insights
    if (gmbPrices.length > 0) {
      const latestGMB = gmbPrices[0];
      if (latestGMB.available_volume && latestGMB.available_volume < 1000) {
        insights.push(`⚠️ Low supply of ${latestGMB.commodity} at GMB ${latestGMB.location} (${latestGMB.available_volume} tons available)`);
      }
    }

    // Statistical insights
    if (statistics.length > 0) {
      const productionStats = statistics.filter(s => s.indicator.includes('production') || s.indicator.includes('yield'));
      if (productionStats.length > 0) {
        const totalProduction = productionStats.reduce((sum, stat) => sum + stat.value, 0);
        insights.push(`📊 Total ${productionStats[0].indicator} recorded: ${totalProduction.toLocaleString()} ${productionStats[0].unit}`);
      }
    }

    return insights;
  }

  /**
   * Mock AMA data for fallback when API is unavailable
   */
  private getMockAMAData(commodity?: string, district?: string): AMAData[] {
    const mockData: AMAData[] = [
      {
        commodity: commodity || 'maize',
        district: district || 'harare',
        price_per_ton: 380,
        price_per_kg: 0.38,
        currency: 'USD',
        date: new Date().toISOString(),
        source: 'AMA',
        grade: 'Grade A',
        volume: 1500,
      },
      {
        commodity: commodity || 'maize',
        district: district || 'harare',
        price_per_ton: 375,
        price_per_kg: 0.375,
        currency: 'USD',
        date: new Date(Date.now() - 86400000).toISOString(), // Yesterday
        source: 'AMA',
        grade: 'Grade A',
        volume: 1200,
      },
    ];

    return mockData;
  }

  /**
   * Mock MSD weather data for fallback
   */
  private getMockMSDData(district?: string): MSDWeatherData[] {
    return [
      {
        station_id: 'HAR001',
        station_name: 'Harare Station',
        district: district || 'harare',
        temperature: 24,
        humidity: 65,
        wind_speed: 12,
        wind_direction: 'SE',
        rainfall_24h: 2.5,
        rainfall_7d: 15.3,
        timestamp: new Date().toISOString(),
        forecast_24h: {
          temperature_max: 28,
          temperature_min: 18,
          rainfall_probability: 30,
          condition: 'Partly Cloudy',
        },
      },
    ];
  }

  /**
   * Mock GMB data for fallback
   */
  private getMockGMBData(commodity?: string, location?: string): GMBData[] {
    return [
      {
        commodity: commodity || 'maize',
        location: location || 'harare',
        buying_price: 350,
        selling_price: 385,
        currency: 'ZWL',
        date: new Date().toISOString(),
        source: 'GMB',
        available_volume: 2500,
        moisture_content: 12.5,
      },
    ];
  }

  /**
   * Mock AGRITEX data for fallback
   */
  private getMockAGRITEXData(district?: string): AGRITEXData[] {
    return [
      {
        extension_officer: 'Mr. John Dube',
        district: district || 'harare',
        phone_number: '+263774123456',
        email: 'john.dube@agritex.gov.zw',
        specialization: ['Crop Production', 'Soil Management'],
        languages: ['en', 'sn'],
      },
    ];
  }

  /**
   * Mock ZIMSTAT data for fallback
   */
  private getMockZIMSTATData(indicator?: string, district?: string): ZIMSTATData[] {
    return [
      {
        indicator: indicator || 'Maize Production',
        district: district || 'harare',
        value: 45000,
        unit: 'tons',
        year: new Date().getFullYear(),
        source: 'ZIMSTAT',
      },
    ];
  }

  /**
   * Health check for all external APIs
   */
  async checkAPIHealth(): Promise<{
    ama: boolean;
    msd: boolean;
    gmb: boolean;
    agritex: boolean;
    zimstat: boolean;
  }> {
    const health = {
      ama: false,
      msd: false,
      gmb: false,
      agritex: false,
      zimstat: false,
    };

    // Test AMA API
    try {
      await this.amaClient.get('/health');
      health.ama = true;
    } catch (error) {
      logger.warn('AMA API health check failed');
    }

    // Test MSD API
    try {
      await this.msdClient.get('/health');
      health.msd = true;
    } catch (error) {
      logger.warn('MSD API health check failed');
    }

    // Test GMB API
    try {
      await this.gmbClient.get('/health');
      health.gmb = true;
    } catch (error) {
      logger.warn('GMB API health check failed');
    }

    // Test AGRITEX API
    try {
      await this.agritexClient.get('/health');
      health.agritex = true;
    } catch (error) {
      logger.warn('AGRITEX API health check failed');
    }

    // Test ZIMSTAT API
    try {
      await this.zimstatClient.get('/health');
      health.zimstat = true;
    } catch (error) {
      logger.warn('ZIMSTAT API health check failed');
    }

    return health;
  }
}

// Export singleton instance
export const externalAPIIntegrationService = new ExternalAPIIntegrationService();
export default ExternalAPIIntegrationService;

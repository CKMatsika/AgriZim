/**
 * Weather Service for AGRIVI AI Engage
 * Integrates with Zimbabwe Meteorological Services Department (MSD) and other weather APIs
 */

import axios, { AxiosInstance } from 'axios';
import { logger } from '@/utils/logger';

export interface WeatherData {
  location: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
  current: {
    temperature: number;
    humidity: number;
    wind_speed: number;
    wind_direction: string;
    condition: string;
    pressure: number;
    visibility: number;
    uv_index: number;
    timestamp: string;
  };
  forecast: Array<{
    date: string;
    temperature_max: number;
    temperature_min: number;
    condition: string;
    precipitation_probability: number;
    humidity: number;
    wind_speed: number;
  }>;
  agricultural: {
    evapotranspiration: number;
    soil_moisture: number;
    growing_degree_days: number;
    frost_risk: 'low' | 'medium' | 'high';
    irrigation_needed: boolean;
  };
  alerts: Array<{
    type: 'rain' | 'drought' | 'frost' | 'heat' | 'storm';
    severity: 'low' | 'medium' | 'high';
    message: string;
    start_date: string;
    end_date: string;
  }>;
}

export interface WeatherStation {
  id: string;
  name: string;
  district: string;
  latitude: number;
  longitude: number;
  elevation: number;
  active: boolean;
}

export interface AgriculturalWeatherAlert {
  id: string;
  type: 'frost' | 'drought' | 'heat_stress' | 'excessive_rain' | 'pest_risk';
  severity: 'low' | 'medium' | 'high';
  crops_affected: string[];
  locations: string[];
  message: string;
  recommendations: string[];
  valid_from: string;
  valid_until: string;
}

class WeatherService {
  private msdClient: AxiosInstance;
  private openWeatherClient: AxiosInstance;

  constructor() {
    // Zimbabwe Meteorological Services Department (MSD)
    this.msdClient = axios.create({
      baseURL: 'https://api.msd.gov.zw/v1',
      timeout: 10000,
      headers: {
        'Authorization': `Bearer ${process.env.MSD_API_KEY || 'your_msd_api_key'}`,
        'Content-Type': 'application/json',
      },
    });

    // OpenWeatherMap as backup
    this.openWeatherClient = axios.create({
      baseURL: 'https://api.openweathermap.org/data/2.5',
      timeout: 10000,
      params: {
        appid: process.env.OPENWEATHER_API_KEY || 'your_openweather_key',
        units: 'metric',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // Response logging and error handling
    [this.msdClient, this.openWeatherClient].forEach(client => {
      client.interceptors.response.use(
        (response) => {
          logger.debug('Weather API Response:', {
            url: response.config.url,
            status: response.status,
            data: response.data,
          });
          return response;
        },
        (error) => {
          logger.error('Weather API Error:', {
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
   * Get current weather for a location
   */
  async getCurrentWeather(location: string, coordinates?: { latitude: number; longitude: number }): Promise<WeatherData | null> {
    try {
      let weatherData: WeatherData | null = null;

      // Try MSD first (primary source for Zimbabwe)
      try {
        const msdResponse = await this.msdClient.get('/weather/current', {
          params: {
            location: location.toLowerCase(),
            lat: coordinates?.latitude,
            lon: coordinates?.longitude,
          },
        });

        if (msdResponse.data) {
          weatherData = this.transformMSDWeather(msdResponse.data, location);
        }
      } catch (error) {
        logger.warn('MSD API call failed, trying OpenWeatherMap:', error);
      }

      // Fallback to OpenWeatherMap if MSD fails
      if (!weatherData && coordinates) {
        try {
          const openWeatherResponse = await this.openWeatherClient.get('/weather', {
            params: {
              lat: coordinates.latitude,
              lon: coordinates.longitude,
            },
          });

          if (openWeatherResponse.data) {
            weatherData = this.transformOpenWeather(openWeatherResponse.data, location);
          }
        } catch (error) {
          logger.warn('OpenWeatherMap API call failed:', error);
        }
      }

      return weatherData;
    } catch (error) {
      logger.error('Failed to get current weather:', error);
      return null;
    }
  }

  /**
   * Get weather forecast for a location
   */
  async getWeatherForecast(location: string, days: number = 7): Promise<WeatherData | null> {
    try {
      let forecastData: WeatherData | null = null;

      // Try MSD forecast first
      try {
        const msdResponse = await this.msdClient.get('/weather/forecast', {
          params: {
            location: location.toLowerCase(),
            days,
          },
        });

        if (msdResponse.data) {
          forecastData = this.transformMSDForecast(msdResponse.data, location);
        }
      } catch (error) {
        logger.warn('MSD forecast API call failed:', error);
      }

      return forecastData;
    } catch (error) {
      logger.error('Failed to get weather forecast:', error);
      return null;
    }
  }

  /**
   * Get agricultural weather alerts
   */
  async getAgriculturalAlerts(location?: string, crop?: string): Promise<AgriculturalWeatherAlert[]> {
    try {
      const alerts: AgriculturalWeatherAlert[] = [];

      try {
        const msdResponse = await this.msdClient.get('/agricultural/alerts', {
          params: {
            location: location?.toLowerCase(),
            crop: crop?.toLowerCase(),
          },
        });

        if (msdResponse.data?.alerts) {
          alerts.push(...msdResponse.data.alerts.map(this.transformMSDAlert));
        }
      } catch (error) {
        logger.warn('MSD alerts API call failed:', error);
      }

      return alerts;
    } catch (error) {
      logger.error('Failed to get agricultural alerts:', error);
      return [];
    }
  }

  /**
   * Get weather stations in a district
   */
  async getWeatherStations(district: string): Promise<WeatherStation[]> {
    try {
      const stations: WeatherStation[] = [];

      try {
        const msdResponse = await this.msdClient.get('/stations', {
          params: {
            district: district.toLowerCase(),
          },
        });

        if (msdResponse.data?.stations) {
          stations.push(...msdResponse.data.stations.map(this.transformMSDStation));
        }
      } catch (error) {
        logger.warn('MSD stations API call failed:', error);
      }

      return stations;
    } catch (error) {
      logger.error('Failed to get weather stations:', error);
      return [];
    }
  }

  /**
   * Analyze weather impact on crops
   */
  async analyzeWeatherImpact(
    location: string,
    crop: string,
    startDate: string,
    endDate: string
  ): Promise<{
    crop: string;
    location: string;
    period: { start: string; end: string };
    temperature_analysis: {
      average: number;
      min: number;
      max: number;
      growing_degree_days: number;
    };
    precipitation_analysis: {
      total: number;
      distribution: string;
      drought_periods: number;
    };
    risk_assessment: {
      frost_risk: 'low' | 'medium' | 'high';
      heat_stress_risk: 'low' | 'medium' | 'high';
      water_stress_risk: 'low' | 'medium' | 'high';
    };
    recommendations: string[];
  }> {
    try {
      // Get historical weather data for the period
      const historicalWeather = await this.getHistoricalWeather(location, startDate, endDate);

      if (!historicalWeather || historicalWeather.length === 0) {
        throw new Error('No historical weather data available');
      }

      // Analyze temperature data
      const temperatures = historicalWeather.map(w => w.current.temperature);
      const avgTemp = temperatures.reduce((sum, temp) => sum + temp, 0) / temperatures.length;
      const minTemp = Math.min(...temperatures);
      const maxTemp = Math.max(...temperatures);

      // Calculate growing degree days (base temperature 10°C for most crops)
      const growingDegreeDays = temperatures
        .map(temp => Math.max(0, temp - 10))
        .reduce((sum, gdd) => sum + gdd, 0);

      // Analyze precipitation
      const precipitation = historicalWeather.map(w => w.agricultural?.evapotranspiration || 0);
      const totalPrecip = precipitation.reduce((sum, precip) => sum + precip, 0);

      // Assess drought periods (days with < 2mm precipitation equivalent)
      const droughtDays = precipitation.filter(precip => precip < 2).length;

      // Risk assessment
      const frostRisk = minTemp < 0 ? 'high' : minTemp < 5 ? 'medium' : 'low';
      const heatStressRisk = maxTemp > 35 ? 'high' : maxTemp > 30 ? 'medium' : 'low';
      const waterStressRisk = droughtDays > 10 ? 'high' : droughtDays > 5 ? 'medium' : 'low';

      // Generate recommendations
      const recommendations = this.generateWeatherRecommendations(
        crop,
        avgTemp,
        totalPrecip,
        frostRisk,
        heatStressRisk,
        waterStressRisk
      );

      return {
        crop,
        location,
        period: { start: startDate, end: endDate },
        temperature_analysis: {
          average: Math.round(avgTemp * 10) / 10,
          min: Math.round(minTemp * 10) / 10,
          max: Math.round(maxTemp * 10) / 10,
          growing_degree_days: Math.round(growingDegreeDays),
        },
        precipitation_analysis: {
          total: Math.round(totalPrecip * 10) / 10,
          distribution: this.assessPrecipitationDistribution(precipitation),
          drought_periods: droughtDays,
        },
        risk_assessment: {
          frost_risk: frostRisk,
          heat_stress_risk: heatStressRisk,
          water_stress_risk: waterStressRisk,
        },
        recommendations,
      };
    } catch (error) {
      logger.error('Weather impact analysis failed:', error);
      throw error;
    }
  }

  /**
   * Transform MSD weather data to standard format
   */
  private transformMSDWeather(msdData: any, location: string): WeatherData {
    return {
      location,
      coordinates: {
        latitude: msdData.latitude || 0,
        longitude: msdData.longitude || 0,
      },
      current: {
        temperature: msdData.temperature,
        humidity: msdData.humidity,
        wind_speed: msdData.wind_speed,
        wind_direction: msdData.wind_direction,
        condition: msdData.condition,
        pressure: msdData.pressure,
        visibility: msdData.visibility,
        uv_index: msdData.uv_index,
        timestamp: msdData.timestamp,
      },
      forecast: msdData.forecast || [],
      agricultural: {
        evapotranspiration: msdData.evapotranspiration || 0,
        soil_moisture: msdData.soil_moisture || 0,
        growing_degree_days: msdData.growing_degree_days || 0,
        frost_risk: msdData.frost_risk || 'low',
        irrigation_needed: msdData.irrigation_needed || false,
      },
      alerts: msdData.alerts || [],
    };
  }

  /**
   * Transform OpenWeatherMap data to standard format
   */
  private transformOpenWeather(owData: any, location: string): WeatherData {
    return {
      location,
      coordinates: {
        latitude: owData.coord.lat,
        longitude: owData.coord.lon,
      },
      current: {
        temperature: owData.main.temp,
        humidity: owData.main.humidity,
        wind_speed: owData.wind.speed,
        wind_direction: this.degreesToDirection(owData.wind.deg),
        condition: owData.weather[0].main,
        pressure: owData.main.pressure,
        visibility: owData.visibility / 1000, // Convert to km
        uv_index: 0, // Not available in basic API
        timestamp: new Date(owData.dt * 1000).toISOString(),
      },
      forecast: [],
      agricultural: {
        evapotranspiration: 0, // Would need calculation
        soil_moisture: 0, // Not available
        growing_degree_days: 0, // Would need calculation
        frost_risk: owData.main.temp < 5 ? 'medium' : 'low',
        irrigation_needed: owData.main.temp > 25 && owData.main.humidity < 40,
      },
      alerts: [],
    };
  }

  /**
   * Transform MSD forecast data
   */
  private transformMSDForecast(msdData: any, location: string): WeatherData {
    return {
      location,
      coordinates: {
        latitude: msdData.latitude || 0,
        longitude: msdData.longitude || 0,
      },
      current: msdData.current || {},
      forecast: msdData.forecast?.map((day: any) => ({
        date: day.date,
        temperature_max: day.temp_max,
        temperature_min: day.temp_min,
        condition: day.condition,
        precipitation_probability: day.precipitation_probability,
        humidity: day.humidity,
        wind_speed: day.wind_speed,
      })) || [],
      agricultural: msdData.agricultural || {},
      alerts: msdData.alerts || [],
    };
  }

  /**
   * Transform MSD station data
   */
  private transformMSDStation(msdStation: any): WeatherStation {
    return {
      id: msdStation.id,
      name: msdStation.name,
      district: msdStation.district,
      latitude: msdStation.latitude,
      longitude: msdStation.longitude,
      elevation: msdStation.elevation,
      active: msdStation.active,
    };
  }

  /**
   * Transform MSD alert data
   */
  private transformMSDAlert(msdAlert: any): AgriculturalWeatherAlert {
    return {
      id: msdAlert.id,
      type: msdAlert.type,
      severity: msdAlert.severity,
      crops_affected: msdAlert.crops_affected,
      locations: msdAlert.locations,
      message: msdAlert.message,
      recommendations: msdAlert.recommendations,
      valid_from: msdAlert.valid_from,
      valid_until: msdAlert.valid_until,
    };
  }

  /**
   * Convert wind direction degrees to text
   */
  private degreesToDirection(degrees: number): string {
    const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    const index = Math.round(degrees / 22.5) % 16;
    return directions[index];
  }

  /**
   * Get historical weather data for analysis
   */
  private async getHistoricalWeather(location: string, startDate: string, endDate: string): Promise<WeatherData[]> {
    // This would typically call historical weather APIs
    // For now, return empty array as placeholder
    return [];
  }

  /**
   * Assess precipitation distribution
   */
  private assessPrecipitationDistribution(precipitation: number[]): string {
    if (precipitation.length === 0) return 'unknown';

    const avg = precipitation.reduce((sum, p) => sum + p, 0) / precipitation.length;
    const variance = precipitation.reduce((sum, p) => sum + Math.pow(p - avg, 2), 0) / precipitation.length;

    if (variance < 1) return 'even';
    if (variance < 4) return 'moderate';
    return 'uneven';
  }

  /**
   * Generate weather-based recommendations
   */
  private generateWeatherRecommendations(
    crop: string,
    avgTemp: number,
    totalPrecip: number,
    frostRisk: string,
    heatStressRisk: string,
    waterStressRisk: string
  ): string[] {
    const recommendations: string[] = [];

    // Temperature-based recommendations
    if (frostRisk === 'high') {
      recommendations.push(`❄️ High frost risk - protect ${crop} crops with frost cloth or irrigation`);
    }

    if (heatStressRisk === 'high') {
      recommendations.push(`🌡️ High heat stress risk - ensure adequate irrigation for ${crop}`);
    }

    if (avgTemp < 15) {
      recommendations.push(`📉 Cool temperatures may slow ${crop} growth - consider greenhouse protection`);
    }

    // Water-based recommendations
    if (waterStressRisk === 'high') {
      recommendations.push(`💧 Water stress detected - increase irrigation frequency for ${crop}`);
    }

    if (totalPrecip < 10) {
      recommendations.push(`🌧️ Low rainfall - supplementary irrigation recommended for ${crop}`);
    }

    // Crop-specific recommendations
    if (crop === 'maize' && avgTemp > 30) {
      recommendations.push(`🌽 High temperatures may affect maize pollination - ensure adequate water during flowering`);
    }

    if (crop === 'tobacco' && frostRisk === 'high') {
      recommendations.push(`🚬 Tobacco is sensitive to frost - delay transplanting if frost risk is high`);
    }

    return recommendations;
  }

  /**
   * Get weather-based agricultural advice
   */
  async getAgriculturalAdvice(location: string, crop: string): Promise<{
    crop: string;
    location: string;
    current_advice: string[];
    weekly_forecast: string[];
    seasonal_outlook: string[];
    irrigation_schedule: string[];
  }> {
    try {
      const [currentWeather, forecast, alerts] = await Promise.all([
        this.getCurrentWeather(location),
        this.getWeatherForecast(location, 7),
        this.getAgriculturalAlerts(location, crop),
      ]);

      const advice = {
        crop,
        location,
        current_advice: [],
        weekly_forecast: [],
        seasonal_outlook: [],
        irrigation_schedule: [],
      };

      if (currentWeather) {
        // Current conditions advice
        if (currentWeather.current.temperature > 30) {
          advice.current_advice.push(`High temperatures today - monitor ${crop} for heat stress`);
        }

        if (currentWeather.current.humidity < 30) {
          advice.current_advice.push(`Low humidity - ${crop} may need additional irrigation`);
        }

        if (currentWeather.agricultural.irrigation_needed) {
          advice.current_advice.push(`Irrigation recommended for ${crop} today`);
        }
      }

      if (forecast && forecast.forecast.length > 0) {
        // Weekly forecast advice
        const hotDays = forecast.forecast.filter(day => day.temperature_max > 30).length;
        const rainyDays = forecast.forecast.filter(day => day.precipitation_probability > 50).length;

        if (hotDays > 3) {
          advice.weekly_forecast.push(`Hot week ahead - ensure adequate water for ${crop}`);
        }

        if (rainyDays > 4) {
          advice.weekly_forecast.push(`Heavy rain expected - check drainage for ${crop} fields`);
        }
      }

      // Seasonal outlook (simplified)
      const currentMonth = new Date().getMonth() + 1; // 1-12
      if (currentMonth >= 10 && currentMonth <= 12) { // Oct-Dec
        advice.seasonal_outlook.push(`Rainy season starting - good time for ${crop} planting`);
      } else if (currentMonth >= 4 && currentMonth <= 9) { // Apr-Sep
        advice.seasonal_outlook.push(`Dry season - plan irrigation for ${crop} crops`);
      }

      // Irrigation schedule
      if (currentWeather) {
        const temp = currentWeather.current.temperature;
        if (temp > 25) {
          advice.irrigation_schedule.push(`Hot conditions - irrigate ${crop} every 3-4 days`);
        } else if (temp < 15) {
          advice.irrigation_schedule.push(`Cool conditions - reduce irrigation to every 7-10 days`);
        } else {
          advice.irrigation_schedule.push(`Moderate conditions - irrigate ${crop} every 5-7 days`);
        }
      }

      return advice;
    } catch (error) {
      logger.error('Failed to get agricultural advice:', error);
      throw error;
    }
  }
}

// Export singleton instance
export const weatherService = new WeatherService();
export default WeatherService;

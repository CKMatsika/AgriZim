/**
 * Agricultural Calculations Service for AGRIVI AI Engage
 * Provides Zimbabwe-specific agricultural calculations and recommendations
 */

import { logger } from '@/utils/logger';

export interface FertilizerCalculation {
  crop: string;
  area_hectares: number;
  fertilizer_type: string;
  application_method: 'basal' | 'top_dressing' | 'foliar';
  recommendation_kg: number;
  cost_estimate: number;
  application_timing: string;
  instructions: string[];
}

export interface IrrigationCalculation {
  crop: string;
  area_hectares: number;
  soil_type: 'sand' | 'loam' | 'clay' | 'mixed';
  irrigation_method: 'flood' | 'sprinkler' | 'drip' | 'center_pivot';
  water_requirement_mm: number;
  irrigation_interval_days: number;
  water_volume_liters: number;
  cost_estimate: number;
  schedule: Array<{
    date: string;
    amount_mm: number;
    duration_hours: number;
  }>;
}

export interface YieldCalculation {
  crop: string;
  area_hectares: number;
  variety: string;
  expected_yield_tons: number;
  expected_revenue: number;
  production_cost: number;
  net_profit: number;
  break_even_price: number;
  risk_factors: string[];
}

export interface PestControlCalculation {
  crop: string;
  area_hectares: number;
  pest_type: string;
  infestation_level: 'low' | 'medium' | 'high' | 'severe';
  pesticide_recommendation: string;
  application_rate: string;
  cost_per_hectare: number;
  total_cost: number;
  application_method: string;
  safety_precautions: string[];
}

class AgriculturalCalculationsService {
  private cropData: Map<string, any> = new Map();
  private fertilizerPrices: Map<string, number> = new Map();
  private pesticidePrices: Map<string, number> = new Map();

  constructor() {
    this.initializeCropData();
    this.initializePriceData();
  }

  /**
   * Initialize crop-specific data for calculations
   */
  private initializeCropData(): void {
    this.cropData.set('maize', {
      water_requirement: 600, // mm per season
      fertilizer_needs: {
        basal: { npk: '7:14:7', rate_kg_ha: 300 },
        top_dressing: { npk: '34:0:0', rate_kg_ha: 150 }
      },
      typical_yield: 8, // tons/ha
      growing_season: 120, // days
      critical_water_periods: [45, 75] // days after planting
    });

    this.cropData.set('tobacco', {
      water_requirement: 500, // mm per season
      fertilizer_needs: {
        basal: { npk: '6:23:23', rate_kg_ha: 400 },
        top_dressing: { npk: '15:5:25', rate_kg_ha: 200 }
      },
      typical_yield: 2.5, // tons/ha
      growing_season: 180, // days
      critical_water_periods: [1, 60] // weeks after transplanting
    });

    this.cropData.set('cotton', {
      water_requirement: 700, // mm per season
      fertilizer_needs: {
        basal: { npk: '7:14:7', rate_kg_ha: 250 },
        top_dressing: { npk: '34:0:0', rate_kg_ha: 100 }
      },
      typical_yield: 3, // tons/ha
      growing_season: 150, // days
      critical_water_periods: [60, 90] // days after planting
    });
  }

  /**
   * Initialize price data for calculations
   */
  private initializePriceData(): void {
    // Fertilizer prices (USD per 50kg bag)
    this.fertilizerPrices.set('compound_d', 35);
    this.fertilizerPrices.set('ammonium_nitrate', 28);
    this.fertilizerPrices.set('compound_s', 40);
    this.fertilizerPrices.set('potassium_nitrate', 45);
    this.fertilizerPrices.set('urea', 25);

    // Pesticide prices (USD per liter)
    this.pesticidePrices.set('cypermethrin', 15);
    this.pesticidePrices.set('chlorpyrifos', 18);
    this.pesticidePrices.set('imidacloprid', 22);
    this.pesticidePrices.set('fungicide_copper', 12);
  }

  /**
   * Calculate fertilizer requirements
   */
  calculateFertilizer(
    crop: string,
    areaHectares: number,
    fertilizerType?: string,
    applicationMethod: 'basal' | 'top_dressing' | 'foliar' = 'basal'
  ): FertilizerCalculation {
    try {
      const cropData = this.cropData.get(crop);
      if (!cropData) {
        throw new Error(`Crop data not available for ${crop}`);
      }

      const fertilizerData = cropData.fertilizer_needs[applicationMethod];
      if (!fertilizerData) {
        throw new Error(`Fertilizer data not available for ${applicationMethod} application`);
      }

      // Calculate total fertilizer needed
      const ratePerHectare = fertilizerData.rate_kg_ha;
      const totalKg = ratePerHectare * areaHectares;

      // Determine fertilizer type and price
      let selectedFertilizer = fertilizerType;
      if (!selectedFertilizer) {
        // Auto-select based on crop and application method
        switch (crop) {
          case 'maize':
            selectedFertilizer = applicationMethod === 'basal' ? 'compound_d' : 'ammonium_nitrate';
            break;
          case 'tobacco':
            selectedFertilizer = applicationMethod === 'basal' ? 'compound_s' : 'potassium_nitrate';
            break;
          case 'cotton':
            selectedFertilizer = applicationMethod === 'basal' ? 'compound_d' : 'urea';
            break;
        }
      }

      const pricePer50kg = this.fertilizerPrices.get(selectedFertilizer || 'compound_d') || 35;
      const bagsNeeded = Math.ceil((totalKg / 50) * 1.1); // Add 10% for wastage
      const totalCost = bagsNeeded * pricePer50kg;

      // Generate instructions
      const instructions = this.generateFertilizerInstructions(crop, applicationMethod, fertilizerData);

      return {
        crop,
        area_hectares: areaHectares,
        fertilizer_type: selectedFertilizer || fertilizerData.npk,
        application_method: applicationMethod,
        recommendation_kg: totalKg,
        cost_estimate: totalCost,
        application_timing: this.getFertilizerTiming(crop, applicationMethod),
        instructions,
      };
    } catch (error) {
      logger.error('Fertilizer calculation failed:', error);
      throw error;
    }
  }

  /**
   * Calculate irrigation requirements
   */
  calculateIrrigation(
    crop: string,
    areaHectares: number,
    soilType: 'sand' | 'loam' | 'clay' | 'mixed' = 'loam',
    irrigationMethod: 'flood' | 'sprinkler' | 'drip' | 'center_pivot' = 'sprinkler'
  ): IrrigationCalculation {
    try {
      const cropData = this.cropData.get(crop);
      if (!cropData) {
        throw new Error(`Crop data not available for ${crop}`);
      }

      // Base water requirement (mm per season)
      const baseWaterRequirement = cropData.water_requirement;

      // Adjust for soil type
      const soilAdjustment = {
        sand: 1.2,     // Sandy soils need more water
        loam: 1.0,     // Balanced
        clay: 0.9,     // Clay retains water better
        mixed: 1.0,
      };

      const adjustedWaterRequirement = baseWaterRequirement * soilAdjustment[soilType];

      // Calculate irrigation interval based on crop and conditions
      const irrigationInterval = this.calculateIrrigationInterval(crop, adjustedWaterRequirement);

      // Calculate water volume per irrigation
      const waterPerHectare = (adjustedWaterRequirement / 8) * 10; // Convert mm to liters/ha
      const totalWaterVolume = waterPerHectare * areaHectares;

      // Estimate costs (simplified)
      const costPerLiter = 0.001; // $0.001 per liter (very rough estimate)
      const totalCost = totalWaterVolume * costPerLiter;

      // Generate irrigation schedule
      const schedule = this.generateIrrigationSchedule(crop, areaHectares, irrigationInterval, adjustedWaterRequirement);

      return {
        crop,
        area_hectares: areaHectares,
        soil_type: soilType,
        irrigation_method: irrigationMethod,
        water_requirement_mm: adjustedWaterRequirement,
        irrigation_interval_days: irrigationInterval,
        water_volume_liters: totalWaterVolume,
        cost_estimate: totalCost,
        schedule,
      };
    } catch (error) {
      logger.error('Irrigation calculation failed:', error);
      throw error;
    }
  }

  /**
   * Calculate expected yield and profitability
   */
  calculateYield(
    crop: string,
    areaHectares: number,
    variety: string,
    expectedPricePerTon: number,
    productionCostsPerHectare: number
  ): YieldCalculation {
    try {
      const cropData = this.cropData.get(crop);
      if (!cropData) {
        throw new Error(`Crop data not available for ${crop}`);
      }

      // Base yield from crop data
      let baseYield = cropData.typical_yield;

      // Adjust for variety (simplified)
      const varietyAdjustment = this.getVarietyAdjustment(crop, variety);
      const adjustedYield = baseYield * varietyAdjustment;

      // Calculate total production
      const totalYield = adjustedYield * areaHectares;
      const totalRevenue = totalYield * expectedPricePerTon;
      const totalProductionCost = productionCostsPerHectare * areaHectares;
      const netProfit = totalRevenue - totalProductionCost;

      // Calculate break-even price
      const breakEvenPrice = totalProductionCost / totalYield;

      // Identify risk factors
      const riskFactors = this.identifyRiskFactors(crop, areaHectares, adjustedYield);

      return {
        crop,
        area_hectares: areaHectares,
        variety,
        expected_yield_tons: totalYield,
        expected_revenue: totalRevenue,
        production_cost: totalProductionCost,
        net_profit: netProfit,
        break_even_price: breakEvenPrice,
        risk_factors: riskFactors,
      };
    } catch (error) {
      logger.error('Yield calculation failed:', error);
      throw error;
    }
  }

  /**
   * Calculate pest control requirements
   */
  calculatePestControl(
    crop: string,
    areaHectares: number,
    pestType: string,
    infestationLevel: 'low' | 'medium' | 'high' | 'severe' = 'medium'
  ): PestControlCalculation {
    try {
      // Get pest control recommendations based on crop and pest
      const recommendation = this.getPestControlRecommendation(crop, pestType);

      // Adjust for infestation level
      const infestationMultiplier = {
        low: 0.5,
        medium: 1.0,
        high: 1.5,
        severe: 2.0,
      };

      const adjustedRate = recommendation.application_rate * infestationMultiplier[infestationLevel];
      const totalCost = adjustedRate * areaHectares * (this.pesticidePrices.get(recommendation.pesticide) || 15);

      return {
        crop,
        area_hectares: areaHectares,
        pest_type: pestType,
        infestation_level: infestationLevel,
        pesticide_recommendation: recommendation.pesticide,
        application_rate: adjustedRate.toString(),
        cost_per_hectare: this.pesticidePrices.get(recommendation.pesticide) || 15,
        total_cost: totalCost,
        application_method: recommendation.application_method,
        safety_precautions: recommendation.safety_precautions,
      };
    } catch (error) {
      logger.error('Pest control calculation failed:', error);
      throw error;
    }
  }

  /**
   * Calculate optimal planting density
   */
  calculatePlantingDensity(crop: string, variety: string, soilFertility: 'low' | 'medium' | 'high' = 'medium'): {
    crop: string;
    variety: string;
    recommended_density: number; // plants per hectare
    row_spacing_cm: number;
    plant_spacing_cm: number;
    seed_requirement_kg_ha: number;
    estimated_cost_per_ha: number;
  } {
    // Planting density recommendations (simplified)
    const densityRecommendations: { [key: string]: { [key: string]: number } } = {
      maize: {
        low: 40000,
        medium: 50000,
        high: 60000,
      },
      tobacco: {
        low: 15000,
        medium: 18000,
        high: 22000,
      },
      cotton: {
        low: 80000,
        medium: 100000,
        high: 120000,
      },
    };

    const recommendedDensity = densityRecommendations[crop]?.[soilFertility] || 50000;

    // Calculate spacing (simplified square pattern)
    const areaPerPlant = 10000 / recommendedDensity; // square meters
    const spacing = Math.sqrt(areaPerPlant) * 100; // convert to cm

    // Seed requirement (kg/ha)
    const seedRate = crop === 'maize' ? 25 : crop === 'tobacco' ? 2 : 15;
    const seedRequirement = seedRate * (soilFertility === 'high' ? 0.9 : 1.1); // Adjust for fertility

    // Cost estimate (simplified)
    const seedPricePerKg = crop === 'maize' ? 45 : crop === 'tobacco' ? 80 : 60;
    const estimatedCost = seedRequirement * seedPricePerKg;

    return {
      crop,
      variety,
      recommended_density: recommendedDensity,
      row_spacing_cm: Math.round(spacing),
      plant_spacing_cm: Math.round(spacing),
      seed_requirement_kg_ha: Math.round(seedRequirement * 10) / 10,
      estimated_cost_per_ha: Math.round(estimatedCost),
    };
  }

  /**
   * Calculate fertilizer application timing
   */
  private getFertilizerTiming(crop: string, applicationMethod: string): string {
    const timing: { [key: string]: { [key: string]: string } } = {
      maize: {
        basal: 'At planting',
        top_dressing: '4-6 weeks after planting (knee-high stage)',
      },
      tobacco: {
        basal: '2 weeks before transplanting',
        top_dressing: '2, 4, and 6 weeks after transplanting',
      },
      cotton: {
        basal: 'At planting',
        top_dressing: '6-8 weeks after planting (flowering stage)',
      },
    };

    return timing[crop]?.[applicationMethod] || 'Follow standard agricultural practices';
  }

  /**
   * Generate fertilizer application instructions
   */
  private generateFertilizerInstructions(crop: string, method: string, fertilizerData: any): string[] {
    const instructions: string[] = [];

    instructions.push(`1. Apply ${fertilizerData.rate_kg_ha}kg/ha of ${fertilizerData.npk}`);

    if (method === 'basal') {
      instructions.push('2. Incorporate into soil during land preparation or at planting');
      instructions.push('3. Place fertilizer 5-7cm below seed level');
      instructions.push('4. Ensure good seed-fertilizer separation to prevent burning');
    } else if (method === 'top_dressing') {
      instructions.push('2. Apply when crop is at knee-high stage');
      instructions.push('3. Place fertilizer 10-15cm away from plant base');
      instructions.push('4. Incorporate lightly into soil surface');
    }

    instructions.push('5. Water thoroughly after application');
    instructions.push('6. Monitor crop response and adjust if necessary');

    return instructions;
  }

  /**
   * Calculate irrigation interval
   */
  private calculateIrrigationInterval(crop: string, waterRequirement: number): number {
    // Base calculation: days between irrigations
    const baseInterval = Math.min(7, Math.max(3, 10 - (waterRequirement / 100)));

    // Adjust for crop type
    switch (crop) {
      case 'maize':
        return Math.round(baseInterval * 0.9); // More frequent for maize
      case 'tobacco':
        return Math.round(baseInterval * 1.1); // Less frequent for tobacco
      default:
        return Math.round(baseInterval);
    }
  }

  /**
   * Generate irrigation schedule
   */
  private generateIrrigationSchedule(crop: string, area: number, interval: number, totalWater: number): Array<{
    date: string;
    amount_mm: number;
    duration_hours: number;
  }> {
    const schedule = [];
    const applicationsPerSeason = 8; // Typical number of irrigations
    const waterPerApplication = totalWater / applicationsPerSeason;

    for (let i = 0; i < applicationsPerSeason; i++) {
      const date = new Date();
      date.setDate(date.getDate() + (i * interval));

      // Vary amount slightly for realism
      const variation = 0.9 + (Math.random() * 0.2);
      const amount = waterPerApplication * variation;

      // Estimate duration (assuming 10mm/hour application rate)
      const duration = amount / 10;

      schedule.push({
        date: date.toISOString().split('T')[0],
        amount_mm: Math.round(amount),
        duration_hours: Math.round(duration * 10) / 10,
      });
    }

    return schedule;
  }

  /**
   * Get variety adjustment factor
   */
  private getVarietyAdjustment(crop: string, variety: string): number {
    // Variety yield adjustments (simplified)
    const adjustments: { [key: string]: { [key: string]: number } } = {
      maize: {
        'SC513': 0.9,
        'SC719': 1.1,
        'PAN413': 1.0,
      },
      tobacco: {
        'KRK26': 1.0,
        'T66': 0.95,
        'KM10': 0.9,
      },
    };

    return adjustments[crop]?.[variety] || 1.0;
  }

  /**
   * Identify risk factors for yield calculation
   */
  private identifyRiskFactors(crop: string, area: number, expectedYield: number): string[] {
    const risks: string[] = [];

    // Area-based risks
    if (area < 1) {
      risks.push('Small farm size may increase per-unit production costs');
    } else if (area > 50) {
      risks.push('Large farm size may require mechanization for efficiency');
    }

    // Crop-specific risks
    switch (crop) {
      case 'maize':
        risks.push('Fall Armyworm infestation risk');
        risks.push('Drought during flowering stage');
        risks.push('Price volatility in local markets');
        break;
      case 'tobacco':
        risks.push('Disease pressure in humid conditions');
        risks.push('Weather dependency for curing');
        risks.push('Export market dependency');
        break;
      case 'cotton':
        risks.push('Bollworm resistance development');
        risks.push('Price fluctuations due to global markets');
        risks.push('Weather impact on fiber quality');
        break;
    }

    // General agricultural risks
    risks.push('Climate variability and extreme weather events');
    risks.push('Input cost inflation');
    risks.push('Market access and transportation issues');

    return risks.slice(0, 5); // Return top 5 risks
  }

  /**
   * Get pest control recommendation
   */
  private getPestControlRecommendation(crop: string, pestType: string): {
    pesticide: string;
    application_rate: number;
    application_method: string;
    safety_precautions: string[];
  } {
    // Simplified pest control recommendations
    const recommendations: { [key: string]: { [key: string]: any } } = {
      'maize_fall_armyworm': {
        pesticide: 'cypermethrin',
        application_rate: 0.5, // liters/ha
        application_method: 'Foliar spray',
        safety_precautions: [
          'Wear protective clothing',
          'Apply early morning or late evening',
          'Avoid drift to water sources',
          'Observe 14-day pre-harvest interval'
        ],
      },
      'tobacco_aphids': {
        pesticide: 'imidacloprid',
        application_rate: 0.3,
        application_method: 'Soil drench or foliar spray',
        safety_precautions: [
          'Use in well-ventilated areas',
          'Avoid contact with skin',
          'Keep away from beehives',
          'Observe 21-day pre-harvest interval'
        ],
      },
      'cotton_bollworm': {
        pesticide: 'chlorpyrifos',
        application_rate: 1.0,
        application_method: 'Foliar spray',
        safety_precautions: [
          'Use full protective gear',
          'Apply when pests are active',
          'Rotate with other chemicals',
          'Observe 30-day pre-harvest interval'
        ],
      },
    };

    return recommendations[`${crop}_${pestType}`] || {
      pesticide: 'Consult agricultural extension officer',
      application_rate: 0,
      application_method: 'Professional consultation needed',
      safety_precautions: ['Seek expert advice'],
    };
  }
}

// Export singleton instance
export const agriculturalCalculationsService = new AgriculturalCalculationsService();
export default AgriculturalCalculationsService;

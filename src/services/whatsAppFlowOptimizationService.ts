/**
 * WhatsApp Flow Optimization Service for AGRIVI AI Engage
 * Enhances conversation UX with interactive buttons, lists, and guided flows
 */

import { whatsappService } from './whatsappService';
import { enhancedAIService } from './enhancedAIService';
import { multiLanguageService } from './multiLanguageService';
import { marketIntelligenceService } from './marketIntelligenceService';
import { weatherService } from './weatherService';
import { agriculturalCalculationsService } from './agriculturalCalculationsService';
import { logger } from '@/utils/logger';

export interface WhatsAppFlow {
  id: string;
  name: string;
  trigger_keywords: string[];
  steps: WhatsAppFlowStep[];
  language: 'en' | 'sn' | 'nd';
  category: 'general' | 'weather' | 'market' | 'crop_advice' | 'calculations';
}

export interface WhatsAppFlowStep {
  id: string;
  type: 'text' | 'buttons' | 'list' | 'input' | 'calculation' | 'external_api';
  message: string;
  data_source?: 'weather' | 'market' | 'calculator' | 'ai';
  next_steps?: string[];
  validation?: {
    type: 'number' | 'text' | 'choice' | 'location';
    required?: boolean;
    min?: number;
    max?: number;
    pattern?: string;
  };
  actions?: Array<{
    type: 'api_call' | 'send_message' | 'create_lead' | 'show_calculator';
    label: string;
    value: string;
    data?: any;
  }>;
}

export interface ConversationState {
  conversation_id: string;
  user_id: string;
  current_flow_id?: string;
  current_step_id?: string;
  flow_data: Record<string, any>;
  language: 'en' | 'sn' | 'nd';
  last_activity: Date;
  waiting_for_input: boolean;
}

class WhatsAppFlowOptimizationService {
  private flows: Map<string, WhatsAppFlow> = new Map();
  private conversationStates: Map<string, ConversationState> = new Map();

  constructor() {
    this.initializeFlows();
  }

  /**
   * Initialize WhatsApp conversation flows
   */
  private initializeFlows(): void {
    const flows: WhatsAppFlow[] = [
      // Main menu flow
      {
        id: 'main_menu',
        name: 'Main Menu',
        trigger_keywords: ['hello', 'hi', 'help', 'menu'],
        language: 'en',
        category: 'general',
        steps: [
          {
            id: 'welcome',
            type: 'buttons',
            message: 'Hello! 👋 Welcome to AGRIVI AI Engage for Zimbabwe! 🌾\n\nI can help you with agricultural advice, weather information, market prices, and more. What would you like to know?',
            actions: [
              { type: 'send_message', label: '🌤️ Weather Info', value: 'weather_flow' },
              { type: 'send_message', label: '📊 Market Prices', value: 'market_flow' },
              { type: 'send_message', label: '🌱 Crop Advice', value: 'crop_flow' },
              { type: 'send_message', label: '🧮 Farming Calculator', value: 'calculator_flow' },
            ],
          },
        ],
      },

      // Weather information flow
      {
        id: 'weather_flow',
        name: 'Weather Information',
        trigger_keywords: ['weather', 'rain', 'forecast', 'temperature'],
        language: 'en',
        category: 'weather',
        steps: [
          {
            id: 'ask_location',
            type: 'input',
            message: 'To provide accurate weather information, please share your location or tell me which district you\'re in (e.g., Harare, Bulawayo, Masvingo).',
            validation: { type: 'text', required: true },
            next_steps: ['fetch_weather'],
          },
          {
            id: 'fetch_weather',
            type: 'external_api',
            message: 'Getting current weather information for your area...',
            data_source: 'weather',
            actions: [
              { type: 'api_call', label: 'Get Weather', value: 'get_weather_data' },
            ],
            next_steps: ['show_weather'],
          },
          {
            id: 'show_weather',
            type: 'text',
            message: 'Here\'s the current weather information for your area:',
            data_source: 'weather',
            actions: [
              { type: 'send_message', label: '7-Day Forecast', value: 'forecast_flow' },
              { type: 'send_message', label: 'Agricultural Impact', value: 'weather_impact_flow' },
              { type: 'send_message', label: 'Back to Main Menu', value: 'main_menu' },
            ],
          },
        ],
      },

      // Market prices flow
      {
        id: 'market_flow',
        name: 'Market Prices',
        trigger_keywords: ['price', 'market', 'sell', 'buy'],
        language: 'en',
        category: 'market',
        steps: [
          {
            id: 'ask_crop',
            type: 'buttons',
            message: 'Which crop are you interested in?',
            actions: [
              { type: 'send_message', label: '🌽 Maize', value: 'maize_prices' },
              { type: 'send_message', label: '🚬 Tobacco', value: 'tobacco_prices' },
              { type: 'send_message', label: '🌿 Cotton', value: 'cotton_prices' },
              { type: 'send_message', label: 'Other Crops', value: 'other_crops' },
            ],
          },
          {
            id: 'ask_location',
            type: 'input',
            message: 'Which district or location?',
            validation: { type: 'text', required: true },
            next_steps: ['fetch_prices'],
          },
          {
            id: 'fetch_prices',
            type: 'external_api',
            message: 'Getting current market prices...',
            data_source: 'market',
            actions: [
              { type: 'api_call', label: 'Get Market Data', value: 'get_market_prices' },
            ],
            next_steps: ['show_prices'],
          },
          {
            id: 'show_prices',
            type: 'text',
            message: 'Here are the current market prices:',
            data_source: 'market',
            actions: [
              { type: 'send_message', label: '💰 Selling Tips', value: 'selling_tips' },
              { type: 'send_message', label: '📈 Market Trends', value: 'market_trends' },
              { type: 'send_message', label: 'Back to Main Menu', value: 'main_menu' },
            ],
          },
        ],
      },

      // Crop advice flow
      {
        id: 'crop_flow',
        name: 'Crop Advice',
        trigger_keywords: ['crop', 'advice', 'maize', 'tobacco', 'cotton'],
        language: 'en',
        category: 'crop_advice',
        steps: [
          {
            id: 'ask_crop_type',
            type: 'buttons',
            message: 'Which crop do you need advice about?',
            actions: [
              { type: 'send_message', label: '🌽 Maize', value: 'maize_advice' },
              { type: 'send_message', label: '🚬 Tobacco', value: 'tobacco_advice' },
              { type: 'send_message', label: '🌿 Cotton', value: 'cotton_advice' },
              { type: 'send_message', label: 'Other Crops', value: 'general_crop_advice' },
            ],
          },
          {
            id: 'ask_specific_question',
            type: 'buttons',
            message: 'What specific information do you need?',
            actions: [
              { type: 'send_message', label: '🌱 Planting Guide', value: 'planting_guide' },
              { type: 'send_message', label: '🌿 Fertilizer Advice', value: 'fertilizer_advice' },
              { type: 'send_message', label: '🐛 Pest Management', value: 'pest_management' },
              { type: 'send_message', label: '💧 Irrigation', value: 'irrigation_advice' },
            ],
          },
          {
            id: 'provide_advice',
            type: 'calculation',
            message: 'Here\'s personalized advice for your crop:',
            data_source: 'calculator',
            actions: [
              { type: 'send_message', label: '📞 Contact Expert', value: 'contact_expert' },
              { type: 'send_message', label: '📚 More Resources', value: 'more_resources' },
              { type: 'send_message', label: 'Back to Main Menu', value: 'main_menu' },
            ],
          },
        ],
      },

      // Farming calculator flow
      {
        id: 'calculator_flow',
        name: 'Farming Calculator',
        trigger_keywords: ['calculator', 'calculate', 'cost', 'profit'],
        language: 'en',
        category: 'calculations',
        steps: [
          {
            id: 'ask_calculation_type',
            type: 'buttons',
            message: 'What would you like to calculate?',
            actions: [
              { type: 'send_message', label: '🌱 Fertilizer Needs', value: 'fertilizer_calc' },
              { type: 'send_message', label: '💧 Irrigation Schedule', value: 'irrigation_calc' },
              { type: 'send_message', label: '💰 Profit Calculator', value: 'profit_calc' },
              { type: 'send_message', label: '🐛 Pest Control Cost', value: 'pest_calc' },
            ],
          },
          {
            id: 'gather_inputs',
            type: 'input',
            message: 'Please provide the necessary information for your calculation.',
            validation: { type: 'text', required: true },
            next_steps: ['perform_calculation'],
          },
          {
            id: 'perform_calculation',
            type: 'calculation',
            message: 'Calculating...',
            data_source: 'calculator',
            actions: [
              { type: 'api_call', label: 'Calculate', value: 'perform_calculation' },
            ],
            next_steps: ['show_results'],
          },
          {
            id: 'show_results',
            type: 'text',
            message: 'Here are your calculation results:',
            data_source: 'calculator',
            actions: [
              { type: 'send_message', label: '🔄 Calculate Again', value: 'calculator_flow' },
              { type: 'send_message', label: '📞 Get Quote', value: 'get_quote' },
              { type: 'send_message', label: 'Back to Main Menu', value: 'main_menu' },
            ],
          },
        ],
      },
    ];

    flows.forEach(flow => {
      this.flows.set(flow.id, flow);
    });
  }

  /**
   * Process incoming WhatsApp message and determine flow
   */
  async processWhatsAppMessage(
    phoneNumber: string,
    message: string,
    userProfile: any,
    conversationId: string
  ): Promise<{
    response_type: 'text' | 'buttons' | 'list' | 'location_request';
    message: string;
    buttons?: Array<{ id: string; title: string }>;
    list?: {
      title: string;
      sections: Array<{
        title: string;
        rows: Array<{ id: string; title: string; description?: string }>;
      }>;
    };
    next_flow_id?: string;
    requires_input?: boolean;
  }> {
    try {
      // Get or create conversation state
      let conversationState = this.conversationStates.get(conversationId);

      if (!conversationState) {
        conversationState = {
          conversation_id: conversationId,
          user_id: userProfile?.id || 'unknown',
          flow_data: {},
          language: userProfile?.language_preference || 'en',
          last_activity: new Date(),
          waiting_for_input: false,
        };
        this.conversationStates.set(conversationId, conversationState);
      }

      // Detect language if not set
      if (!conversationState.language || conversationState.language === 'en') {
        const languageDetection = multiLanguageService.detectLanguage(message);
        if (languageDetection.confidence > 0.7) {
          conversationState.language = languageDetection.detected;
        }
      }

      // Check if message triggers a specific flow
      const triggeredFlow = this.detectTriggeredFlow(message);

      if (triggeredFlow && (!conversationState.current_flow_id || conversationState.current_flow_id !== triggeredFlow.id)) {
        // Start new flow
        conversationState.current_flow_id = triggeredFlow.id;
        conversationState.current_step_id = triggeredFlow.steps[0].id;
        conversationState.flow_data = {};
        conversationState.waiting_for_input = false;

        return this.processFlowStep(triggeredFlow, triggeredFlow.steps[0], conversationState, message);
      }

      // Continue existing flow
      if (conversationState.current_flow_id && conversationState.current_step_id) {
        const currentFlow = this.flows.get(conversationState.current_flow_id);
        if (currentFlow) {
          const currentStep = currentFlow.steps.find(step => step.id === conversationState.current_step_id);

          if (currentStep) {
            // Process current step and move to next
            const nextStep = this.getNextStep(currentFlow, currentStep, message, conversationState);

            if (nextStep) {
              conversationState.current_step_id = nextStep.id;
              return this.processFlowStep(currentFlow, nextStep, conversationState, message);
            }
          }
        }
      }

      // Default to AI-powered response
      const aiResponse = await enhancedAIService.processMessage(message, {
        id: conversationId,
        user_profile: userProfile,
      });

      return {
        response_type: 'text',
        message: aiResponse.message,
      };
    } catch (error) {
      logger.error('WhatsApp flow processing failed:', error);
      return {
        response_type: 'text',
        message: 'I\'m having trouble processing your message. Please try again or contact support.',
      };
    }
  }

  /**
   * Detect which flow is triggered by the message
   */
  private detectTriggeredFlow(message: string): WhatsAppFlow | null {
    const normalizedMessage = message.toLowerCase();

    for (const flow of this.flows.values()) {
      if (flow.trigger_keywords.some(keyword => normalizedMessage.includes(keyword))) {
        return flow;
      }
    }

    return null;
  }

  /**
   * Process a specific flow step
   */
  private async processFlowStep(
    flow: WhatsAppFlow,
    step: WhatsAppFlowStep,
    state: ConversationState,
    userMessage: string
  ): Promise<{
    response_type: 'text' | 'buttons' | 'list' | 'location_request';
    message: string;
    buttons?: Array<{ id: string; title: string }>;
    list?: {
      title: string;
      sections: Array<{
        title: string;
        rows: Array<{ id: string; title: string; description?: string }>;
      }>;
    };
    next_flow_id?: string;
    requires_input?: boolean;
  }> {
    // Replace placeholders in message with stored data
    let processedMessage = this.processMessageTemplate(step.message, state.flow_data);

    // Handle different step types
    switch (step.type) {
      case 'buttons':
        return {
          response_type: 'buttons',
          message: processedMessage,
          buttons: step.actions?.map(action => ({
            id: action.value,
            title: action.label,
          })) || [],
          requires_input: false,
        };

      case 'list':
        // Generate list from data source
        const listData = await this.generateListData(step.data_source, state);
        return {
          response_type: 'list',
          message: processedMessage,
          list: listData,
          requires_input: false,
        };

      case 'input':
        state.waiting_for_input = true;
        return {
          response_type: 'text',
          message: processedMessage,
          requires_input: true,
        };

      case 'calculation':
        // Perform calculation and format result
        const calculationResult = await this.performCalculation(step.data_source, state, userMessage);
        processedMessage = this.processMessageTemplate(processedMessage, calculationResult);

        return {
          response_type: 'text',
          message: processedMessage,
          buttons: step.actions?.map(action => ({
            id: action.value,
            title: action.label,
          })) || [],
          requires_input: false,
        };

      case 'external_api':
        // Fetch data from external API
        const apiResult = await this.fetchExternalData(step.data_source, state);
        processedMessage = this.processMessageTemplate(processedMessage, apiResult);

        return {
          response_type: 'text',
          message: processedMessage,
          buttons: step.actions?.map(action => ({
            id: action.value,
            title: action.label,
          })) || [],
          requires_input: false,
        };

      default:
        return {
          response_type: 'text',
          message: processedMessage,
          requires_input: false,
        };
    }
  }

  /**
   * Get next step in flow
   */
  private getNextStep(
    flow: WhatsAppFlow,
    currentStep: WhatsAppFlowStep,
    userMessage: string,
    state: ConversationState
  ): WhatsAppFlowStep | null {
    if (!currentStep.next_steps || currentStep.next_steps.length === 0) {
      return null;
    }

    // For input steps, validate user input and determine next step
    if (currentStep.type === 'input') {
      const validation = currentStep.validation;
      if (validation) {
        const isValid = this.validateInput(userMessage, validation);

        if (isValid) {
          // Store input data for use in next steps
          state.flow_data[currentStep.id] = userMessage;
          state.waiting_for_input = false;

          // Return next step
          return flow.steps.find(step => step.id === currentStep.next_steps?.[0]) || null;
        } else {
          // Invalid input - stay on current step or show error
          return currentStep;
        }
      }
    }

    // For button/list selections, use the selected value
    if (currentStep.actions) {
      const selectedAction = currentStep.actions.find(action => action.value === userMessage);

      if (selectedAction) {
        state.flow_data[currentStep.id] = selectedAction.value;

        if (selectedAction.type === 'send_message') {
          // Transition to new flow
          return this.findStepById(flow, currentStep.next_steps?.[0] || '');
        }
      }
    }

    // Default to next step in sequence
    const currentIndex = flow.steps.findIndex(step => step.id === currentStep.id);
    return flow.steps[currentIndex + 1] || null;
  }

  /**
   * Process message template with data
   */
  private processMessageTemplate(template: string, data: Record<string, any>): string {
    let processed = template;

    // Replace placeholders like {{variable}} with data
    Object.entries(data).forEach(([key, value]) => {
      const placeholder = `{{${key}}}`;
      processed = processed.replace(new RegExp(placeholder, 'g'), String(value));
    });

    return processed;
  }

  /**
   * Validate user input
   */
  private validateInput(input: string, validation: any): boolean {
    switch (validation.type) {
      case 'number':
        const num = parseFloat(input);
        return !isNaN(num) &&
               (validation.min === undefined || num >= validation.min) &&
               (validation.max === undefined || num <= validation.max);

      case 'text':
        return validation.required ? input.trim().length > 0 : true;

      case 'choice':
        return validation.options ? validation.options.includes(input) : true;

      case 'location':
        // Basic location validation (district names)
        const districts = ['harare', 'bulawayo', 'mutare', 'gweru', 'masvingo', 'bindura'];
        return districts.some(district => input.toLowerCase().includes(district));

      default:
        return true;
    }
  }

  /**
   * Generate list data from external sources
   */
  private async generateListData(dataSource: string | undefined, state: ConversationState): Promise<{
    title: string;
    sections: Array<{
      title: string;
      rows: Array<{ id: string; title: string; description?: string }>;
    }>;
  } | null> {
    if (!dataSource) return null;

    try {
      switch (dataSource) {
        case 'weather':
          const weatherData = await weatherService.getCurrentWeather(state.flow_data.ask_location || '');
          if (weatherData) {
            return {
              title: 'Weather Information',
              sections: [
                {
                  title: 'Current Conditions',
                  rows: [
                    {
                      id: 'current_temp',
                      title: `Temperature: ${weatherData.current.temperature}°C`,
                      description: weatherData.current.condition,
                    },
                    {
                      id: 'forecast',
                      title: 'View Forecast',
                      description: '7-day weather forecast',
                    },
                  ],
                },
              ],
            };
          }
          break;

        case 'market':
          const marketPrices = await marketIntelligenceService.getCurrentPrices(
            state.flow_data.ask_crop || '',
            state.flow_data.ask_location || ''
          );
          if (marketPrices.length > 0) {
            return {
              title: 'Market Prices',
              sections: [
                {
                  title: 'Current Prices',
                  rows: marketPrices.slice(0, 5).map((price, index) => ({
                    id: `price_${index}`,
                    title: `${price.crop}: ${price.currency} ${price.price_per_unit}/${price.unit}`,
                    description: `${price.location} - ${price.source}`,
                  })),
                },
              ],
            };
          }
          break;

        case 'calculator':
          return {
            title: 'Farming Calculator',
            sections: [
              {
                title: 'Available Calculations',
                rows: [
                  {
                    id: 'fertilizer_calc',
                    title: 'Fertilizer Requirements',
                    description: 'Calculate fertilizer needs for your crop',
                  },
                  {
                    id: 'irrigation_calc',
                    title: 'Irrigation Schedule',
                    description: 'Plan your irrigation timing and volume',
                  },
                  {
                    id: 'profit_calc',
                    title: 'Profit Calculator',
                    description: 'Estimate potential profits',
                  },
                ],
              },
            ],
          };
      }

      return null;
    } catch (error) {
      logger.error('Failed to generate list data:', error);
      return null;
    }
  }

  /**
   * Perform calculation based on flow data
   */
  private async performCalculation(dataSource: string | undefined, state: ConversationState, userMessage: string): Promise<Record<string, any>> {
    if (!dataSource) return {};

    try {
      switch (dataSource) {
        case 'calculator':
          // Parse user input for calculation type
          if (userMessage.includes('fertilizer')) {
            const calc = agriculturalCalculationsService.calculateFertilizer(
              state.flow_data.ask_crop || 'maize',
              parseFloat(state.flow_data.area || '1'),
              undefined,
              'basal'
            );

            return {
              calculation_type: 'fertilizer',
              crop: calc.crop,
              area: calc.area_hectares,
              fertilizer_needed: calc.recommendation_kg,
              cost: calc.cost_estimate,
              instructions: calc.instructions.join('\n'),
            };
          }

          if (userMessage.includes('irrigation')) {
            const calc = agriculturalCalculationsService.calculateIrrigation(
              state.flow_data.ask_crop || 'maize',
              parseFloat(state.flow_data.area || '1'),
              'loam',
              'sprinkler'
            );

            return {
              calculation_type: 'irrigation',
              crop: calc.crop,
              water_needed: calc.water_volume_liters,
              interval_days: calc.irrigation_interval_days,
              cost: calc.cost_estimate,
              schedule: calc.schedule.slice(0, 3), // Next 3 irrigations
            };
          }

          break;

        case 'weather':
          const weatherData = await weatherService.getCurrentWeather(state.flow_data.ask_location || '');
          if (weatherData) {
            return {
              location: weatherData.location,
              temperature: weatherData.current.temperature,
              condition: weatherData.current.condition,
              humidity: weatherData.current.humidity,
              forecast: weatherData.forecast.slice(0, 3),
            };
          }
          break;

        case 'market':
          const marketPrices = await marketIntelligenceService.getCurrentPrices(
            state.flow_data.ask_crop || '',
            state.flow_data.ask_location || ''
          );

          if (marketPrices.length > 0) {
            const latestPrice = marketPrices[0];
            return {
              crop: latestPrice.crop,
              location: latestPrice.location,
              current_price: latestPrice.price_per_unit,
              currency: latestPrice.currency,
              source: latestPrice.source,
              trend: latestPrice.trend,
            };
          }
          break;
      }

      return {};
    } catch (error) {
      logger.error('Failed to perform calculation:', error);
      return { error: 'Calculation failed' };
    }
  }

  /**
   * Fetch external data for API steps
   */
  private async fetchExternalData(dataSource: string | undefined, state: ConversationState): Promise<Record<string, any>> {
    if (!dataSource) return {};

    try {
      switch (dataSource) {
        case 'weather':
          const weatherData = await weatherService.getCurrentWeather(state.flow_data.ask_location || '');
          return weatherData ? {
            temperature: weatherData.current.temperature,
            condition: weatherData.current.condition,
            humidity: weatherData.current.humidity,
            location: weatherData.location,
          } : { error: 'Weather data not available' };

        case 'market':
          const marketPrices = await marketIntelligenceService.getCurrentPrices(
            state.flow_data.ask_crop || '',
            state.flow_data.ask_location || ''
          );

          return marketPrices.length > 0 ? {
            crop: marketPrices[0].crop,
            price: marketPrices[0].price_per_unit,
            location: marketPrices[0].location,
            currency: marketPrices[0].currency,
          } : { error: 'Market data not available' };

        default:
          return {};
      }
    } catch (error) {
      logger.error('Failed to fetch external data:', error);
      return { error: 'Data fetch failed' };
    }
  }

  /**
   * Find step by ID in flow
   */
  private findStepById(flow: WhatsAppFlow, stepId: string): WhatsAppFlowStep | null {
    return flow.steps.find(step => step.id === stepId) || null;
  }

  /**
   * Update conversation state
   */
  updateConversationState(conversationId: string, updates: Partial<ConversationState>): void {
    const state = this.conversationStates.get(conversationId);
    if (state) {
      Object.assign(state, updates, { last_activity: new Date() });
    }
  }

  /**
   * Clean up inactive conversation states
   */
  cleanupInactiveStates(): void {
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);

    for (const [conversationId, state] of this.conversationStates.entries()) {
      if (state.last_activity < thirtyMinutesAgo) {
        this.conversationStates.delete(conversationId);
      }
    }
  }
}

// Export singleton instance
export const whatsAppFlowOptimizationService = new WhatsAppFlowOptimizationService();
export default WhatsAppFlowOptimizationService;

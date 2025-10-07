/**
 * Multi-Language Service for AGRIVI AI Engage
 * Supports English, Shona (chiShona), and Ndebele (isiNdebele)
 */

import { logger } from '@/utils/logger';

export interface Translation {
  key: string;
  english: string;
  shona: string;
  ndebele: string;
  context?: string;
}

export interface LocalizedResponse {
  language: 'en' | 'sn' | 'nd';
  original: string;
  translated: string;
  confidence: number;
}

export interface LanguageDetection {
  detected: 'en' | 'sn' | 'nd';
  confidence: number;
  alternatives?: Array<{
    language: 'en' | 'sn' | 'nd';
    confidence: number;
  }>;
}

class MultiLanguageService {
  private translations: Map<string, Translation> = new Map();
  private commonPhrases: Map<string, { [key: string]: string }> = new Map();

  constructor() {
    this.initializeTranslations();
    this.initializeCommonPhrases();
  }

  /**
   * Initialize agricultural translations
   */
  private initializeTranslations(): void {
    const translationData: Translation[] = [
      // Greetings and basic interactions
      {
        key: 'greeting',
        english: 'Hello! Welcome to AGRIVI AI Engage for Zimbabwe!',
        shona: 'Mhoro! Tinokugamuchirai kuAGRIVI AI Engage yeZimbabwe!',
        ndebele: 'Sawubona! Siyakwamukela ku-AGRIVI AI Engage yeZimbabwe!',
      },
      {
        key: 'ask_crop',
        english: 'What crops are you growing?',
        shona: 'Mbeu dzipi dzaurima?',
        ndebele: 'Yimaphi amasimu olima kuwo?',
      },
      {
        key: 'ask_location',
        english: 'Which district are you in?',
        shona: 'Uri kudunhu ripi?',
        ndebele: 'Usekhuphi?',
      },

      // Weather-related translations
      {
        key: 'weather_today',
        english: 'What is the weather like today?',
        shona: 'Mamririro ekunze anonzi kudii nhasi?',
        ndebele: 'Sinjani isimo sezulu namhlanje?',
      },
      {
        key: 'rain_forecast',
        english: 'Will it rain this week?',
        shona: 'Pachanova nemvura svondo rino?',
        ndebele: 'Lizona kuna imvula kuleliviki?',
      },
      {
        key: 'hot_weather',
        english: 'It is very hot today',
        shona: 'Kupisa zvikuru nhasi',
        ndebele: 'Kushisa kakhulu namhlanje',
      },

      // Crop-specific translations
      {
        key: 'maize_advice',
        english: 'For maize farming, use SC513 variety for drought-prone areas',
        shona: 'Pakurima chibage, shandisa SC513 munzvimbo dzakaoma',
        ndebele: 'Ekulimeni ummbila, sebenzisa uhlobo lwe-SC513 ezindaweni ezomile',
      },
      {
        key: 'tobacco_care',
        english: 'Tobacco needs careful irrigation during the first 8 weeks',
        shona: 'Fodya inoda kudiridzwa zvakanaka mumasvondo masere ekutanga',
        ndebele: 'Ugwayi udinga ukuniswa ngokucophelela emavikini ayisishiyagalombili okuqala',
      },

      // Market-related translations
      {
        key: 'market_prices',
        english: 'What are the current market prices?',
        shona: 'Mitengo yemusika yazvino ndeyekuii?',
        ndebele: 'Yimalini amanani emakethe njengamanje?',
      },
      {
        key: 'selling_advice',
        english: 'Consider selling at the Grain Marketing Board',
        shona: 'Funga nezvekutengesa paGrain Marketing Board',
        ndebele: 'Cabanga ngokuthengisa eGrain Marketing Board',
      },

      // Pest and disease translations
      {
        key: 'pest_problem',
        english: 'I have a pest problem in my maize field',
        shona: 'Ndine dambudziko rezvipembenene mumunda wangu wechibage',
        ndebele: 'Nginenkinga yezinambuzane ensimini yami yombila',
      },
      {
        key: 'disease_identification',
        english: 'Can you help identify this disease?',
        shona: 'Ungandibatsira kuziva chirwere ichi?',
        ndebele: 'Ungangisiza ukubona lesisifo?',
      },

      // Help and support
      {
        key: 'help_message',
        english: 'I can help you with weather, market prices, crop advice, and more',
        shona: 'Ndinogona kukubatsira nemamiriro ekunze, mitengo yemusika, mazano ezvirimwa nezvimwe',
        ndebele: 'Ngingakusiza ngesimo sezulu, amanani emakethe, amaluleko ezitshalo nokunye',
      },
      {
        key: 'contact_support',
        english: 'For more help, contact AGRITEX extension officers',
        shona: 'Kuti uwane rubatsiro rwakawanda, bata maAGRITEX extension officers',
        ndebele: 'Ukuze uthole usizo oluthe xaxa, thinta amaphoyisa e-AGRITEX',
      },
    ];

    translationData.forEach(translation => {
      this.translations.set(translation.key, translation);
    });
  }

  /**
   * Initialize common phrases for language detection
   */
  private initializeCommonPhrases(): void {
    // English common words
    this.commonPhrases.set('en', {
      'hello': 'greeting', 'hi': 'greeting', 'help': 'help', 'weather': 'weather',
      'rain': 'weather', 'price': 'market', 'maize': 'crop', 'tobacco': 'crop',
      'cotton': 'crop', 'plant': 'planting', 'harvest': 'harvesting'
    });

    // Shona common words
    this.commonPhrases.set('sn', {
      'mhoro': 'greeting', 'mangwanani': 'greeting', 'rubatsiro': 'help', 'kunze': 'weather',
      'mvura': 'weather', 'mutengo': 'market', 'chibage': 'crop', 'fodya': 'crop',
      'donje': 'crop', 'kurima': 'planting', 'kukohwa': 'harvesting'
    });

    // Ndebele common words
    this.commonPhrases.set('nd', {
      'sawubona': 'greeting', 'kusasa': 'greeting', 'usizo': 'help', 'zulu': 'weather',
      'imvula': 'weather', 'intengo': 'market', 'mmbila': 'crop', 'ugwayi': 'crop',
      'ukotini': 'crop', 'ukulima': 'planting', 'ukuvuna': 'harvesting'
    });
  }

  /**
   * Detect language from message
   */
  detectLanguage(message: string): LanguageDetection {
    const normalizedMessage = message.toLowerCase().trim();
    const words = normalizedMessage.split(/\s+/);

    // Count matches for each language
    const scores = {
      en: 0,
      sn: 0,
      nd: 0,
    };

    words.forEach(word => {
      // Check English words
      if (this.commonPhrases.get('en')?.[word]) {
        scores.en++;
      }

      // Check Shona words
      if (this.commonPhrases.get('sn')?.[word]) {
        scores.sn++;
      }

      // Check Ndebele words
      if (this.commonPhrases.get('nd')?.[word]) {
        scores.nd++;
      }
    });

    // Calculate confidence scores
    const totalWords = words.length;
    if (totalWords === 0) {
      return { detected: 'en', confidence: 0.5 };
    }

    const confidences = {
      en: scores.en / totalWords,
      sn: scores.sn / totalWords,
      nd: scores.nd / totalWords,
    };

    // Find highest confidence
    let detected: 'en' | 'sn' | 'nd' = 'en';
    let maxConfidence = confidences.en;

    if (confidences.sn > maxConfidence) {
      detected = 'sn';
      maxConfidence = confidences.sn;
    }

    if (confidences.nd > maxConfidence) {
      detected = 'nd';
      maxConfidence = confidences.nd;
    }

    // Generate alternatives
    const alternatives = Object.entries(confidences)
      .filter(([lang, conf]) => conf > 0.1)
      .sort(([, a], [, b]) => b - a)
      .map(([lang, conf]) => ({
        language: lang as 'en' | 'sn' | 'nd',
        confidence: conf,
      }));

    return {
      detected,
      confidence: maxConfidence,
      alternatives: alternatives.length > 1 ? alternatives : undefined,
    };
  }

  /**
   * Translate text to target language
   */
  translate(text: string, targetLanguage: 'en' | 'sn' | 'nd'): LocalizedResponse {
    const detection = this.detectLanguage(text);

    // If already in target language, return as-is
    if (detection.detected === targetLanguage) {
      return {
        language: targetLanguage,
        original: text,
        translated: text,
        confidence: 1.0,
      };
    }

    // Find translation by matching common patterns
    const translated = this.findBestTranslation(text, targetLanguage);

    return {
      language: targetLanguage,
      original: text,
      translated,
      confidence: 0.7, // Moderate confidence for pattern matching
    };
  }

  /**
   * Find best translation using pattern matching
   */
  private findBestTranslation(text: string, targetLanguage: 'en' | 'sn' | 'nd'): string {
    const normalizedText = text.toLowerCase();

    // Try to find exact matches first
    for (const [key, translation] of this.translations.entries()) {
      if (translation.english.toLowerCase().includes(normalizedText) ||
          normalizedText.includes(translation.english.toLowerCase())) {
        switch (targetLanguage) {
          case 'sn': return translation.shona;
          case 'nd': return translation.ndebele;
          default: return translation.english;
        }
      }
    }

    // Try partial matching for common agricultural terms
    const agTerms = [
      { en: 'maize', sn: 'chibage', nd: 'mmbila' },
      { en: 'tobacco', sn: 'fodya', nd: 'ugwayi' },
      { en: 'cotton', sn: 'donje', nd: 'ukotini' },
      { en: 'weather', sn: 'mamiriro ekunze', nd: 'isimo sezulu' },
      { en: 'price', sn: 'mutengo', nd: 'intengo' },
      { en: 'plant', sn: 'kurima', nd: 'ukulima' },
      { en: 'harvest', sn: 'kukohwa', nd: 'ukuvuna' },
    ];

    for (const term of agTerms) {
      if (normalizedText.includes(term.en)) {
        switch (targetLanguage) {
          case 'sn': return normalizedText.replace(term.en, term.sn);
          case 'nd': return normalizedText.replace(term.en, term.nd);
        }
      }
    }

    // Return original text if no translation found
    return text;
  }

  /**
   * Get localized response for common queries
   */
  getLocalizedResponse(intent: string, language: 'en' | 'sn' | 'nd'): string {
    const translation = this.translations.get(intent);
    if (!translation) {
      return 'Translation not available';
    }

    switch (language) {
      case 'sn': return translation.shona;
      case 'nd': return translation.ndebele;
      default: return translation.english;
    }
  }

  /**
   * Generate multilingual agricultural advice
   */
  generateAgriculturalAdvice(crop: string, topic: string, language: 'en' | 'sn' | 'nd'): string {
    const advice = this.getCropAdvice(crop, topic);

    if (language === 'en') {
      return advice.english;
    }

    // Translate advice to target language
    return this.translateAdvice(advice.english, language);
  }

  /**
   * Get crop-specific advice in multiple languages
   */
  private getCropAdvice(crop: string, topic: string): { english: string; shona?: string; ndebele?: string } {
    const advice: { [key: string]: { english: string; shona?: string; ndebele?: string } } = {
      'maize_planting': {
        english: 'Plant maize from October to December. Use SC513 for drought-prone areas and SC719 for high-rainfall areas.',
        shona: 'Kurima chibage kubva muna October kusvika December. Shandisa SC513 munzvimbo dzakaoma uye SC719 munzvimbo dzine mvura yakawanda.',
        ndebele: 'Tshala ummbila kusuka ngo-October kuya ku-December. Sebenzisa i-SC513 ezindaweni ezomile kanye ne-SC719 ezindaweni ezinemvula enkulu.',
      },
      'maize_fertilizer': {
        english: 'Apply Compound D (7:14:7) at planting and Ammonium Nitrate for top-dressing 4-6 weeks later.',
        shona: 'Shandisa Compound D (7:14:7) pakudyara uye Ammonium Nitrate pakukura 4-6 mavhiki gare gare.',
        ndebele: 'Faka i-Compound D (7:14:7) ngesikhathi sokutshala kanye ne-Ammonium Nitrate uma ukhulisa emavikini ama-4-6 kamuva.',
      },
      'tobacco_irrigation': {
        english: 'Tobacco needs regular irrigation during the first 8 weeks after transplanting.',
        shona: 'Fodya inoda kudiridzwa nguva dzose mumasvondo masere ekutanga mushure mekudyarwa.',
        ndebele: 'Ugwayi udinga ukuniswa njalo emavikini ayisishiyagalombili okuqala emva kokutshalwa.',
      },
    };

    return advice[`${crop}_${topic}`] || {
      english: `General ${crop} advice for ${topic}. Please consult agricultural extension officers for specific recommendations.`,
    };
  }

  /**
   * Translate agricultural advice
   */
  private translateAdvice(englishAdvice: string, targetLanguage: 'en' | 'sn' | 'nd'): string {
    // Simple translation for common agricultural terms
    const translations: { [key: string]: { sn: string; nd: string } } = {
      'maize': { sn: 'chibage', nd: 'mmbila' },
      'tobacco': { sn: 'fodya', nd: 'ugwayi' },
      'cotton': { sn: 'donje', nd: 'ukotini' },
      'planting': { sn: 'kudyara', nd: 'ukutshala' },
      'fertilizer': { sn: 'fetiraiza', nd: 'umanyolo' },
      'irrigation': { sn: 'kudiridza', nd: 'ukunisela' },
      'harvest': { sn: 'kukohwa', nd: 'ukuvuna' },
      'weather': { sn: 'mamiriro ekunze', nd: 'isimo sezulu' },
      'price': { sn: 'mutengo', nd: 'intengo' },
      'market': { sn: 'musika', nd: 'imakethe' },
    };

    let translated = englishAdvice;

    // Replace English terms with target language equivalents
    Object.entries(translations).forEach(([english, localized]) => {
      const regex = new RegExp(`\\b${english}\\b`, 'gi');
      const replacement = localized[targetLanguage as keyof typeof localized];

      if (replacement) {
        translated = translated.replace(regex, replacement);
      }
    });

    return translated;
  }

  /**
   * Format numbers for different languages
   */
  formatNumber(number: number, language: 'en' | 'sn' | 'nd'): string {
    switch (language) {
      case 'sn':
      case 'nd':
        // For Shona and Ndebele, use English number format but with local context
        return number.toLocaleString('en-ZW');
      default:
        return number.toLocaleString('en-ZW');
    }
  }

  /**
   * Format currency for different languages
   */
  formatCurrency(amount: number, currency: string, language: 'en' | 'sn' | 'nd'): string {
    const formattedAmount = this.formatNumber(amount, language);

    switch (language) {
      case 'sn':
        return `${currency} ${formattedAmount} (mari yemusika)`;
      case 'nd':
        return `${currency} ${formattedAmount} (imali yemakethe)`;
      default:
        return `${currency} ${formattedAmount}`;
    }
  }

  /**
   * Get language-specific date format
   */
  formatDate(date: Date, language: 'en' | 'sn' | 'nd'): string {
    switch (language) {
      case 'sn':
        return date.toLocaleDateString('en-ZW', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        });
      case 'nd':
        return date.toLocaleDateString('en-ZW', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        });
      default:
        return date.toLocaleDateString('en-ZW', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
    }
  }
}

// Export singleton instance
export const multiLanguageService = new MultiLanguageService();
export default MultiLanguageService;

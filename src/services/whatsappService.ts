import axios, { AxiosInstance } from 'axios';
import { config } from '@/config';
import { logger } from '@/utils/logger';

/**
 * WhatsApp Business API service for AGRIVI AI Engage
 */

export interface WhatsAppMessage {
  from: string;
  id: string;
  timestamp: string;
  type: 'text' | 'image' | 'location' | 'audio' | 'document' | 'video';
  text?: {
    body: string;
  };
  image?: {
    caption?: string;
    mime_type: string;
    sha256: string;
    id: string;
  };
  location?: {
    latitude: number;
    longitude: number;
    name?: string;
    address?: string;
  };
  audio?: {
    mime_type: string;
    sha256: string;
    id: string;
    voice?: boolean;
  };
  document?: {
    caption?: string;
    filename?: string;
    mime_type: string;
    sha256: string;
    id: string;
  };
  video?: {
    caption?: string;
    mime_type: string;
    sha256: string;
    id: string;
  };
}

export interface WhatsAppWebhookPayload {
  object: string;
  entry: Array<{
    id: string;
    changes: Array<{
      value: {
        messaging_product: string;
        metadata: {
          display_phone_number: string;
          phone_number_id: string;
        };
        messages?: WhatsAppMessage[];
        statuses?: Array<{
          id: string;
          status: string;
          timestamp: string;
          recipient_id: string;
          conversation?: {
            id: string;
            expiration_timestamp?: string;
            origin: {
              type: string;
            };
          };
          pricing?: {
            billable: boolean;
            pricing_model: string;
            category: string;
          };
        }>;
      };
      field: string;
    }>;
  }>;
}

export interface WhatsAppSendMessageRequest {
  messaging_product: 'whatsapp';
  recipient_type?: 'individual';
  to: string;
  type: 'text' | 'template' | 'image' | 'document' | 'audio' | 'video' | 'location';
  text?: {
    body: string;
    preview_url?: boolean;
  };
  template?: {
    name: string;
    language: {
      code: string;
    };
    components?: Array<{
      type: 'header' | 'body' | 'button';
      sub_type?: 'quick_reply' | 'url';
      index?: string;
      parameters?: Array<{
        type: 'text' | 'currency' | 'date_time' | 'image' | 'document' | 'video';
        text?: string;
        currency?: {
          fallback_value: string;
          code: string;
          amount_1000: number;
        };
        date_time?: {
          fallback_value: string;
        };
        image?: {
          link: string;
        };
        document?: {
          link: string;
        };
        video?: {
          link: string;
        };
      }>;
    }>;
  };
  image?: {
    link?: string;
    caption?: string;
    provider?: {
      name?: string;
    };
  };
  document?: {
    link: string;
    caption?: string;
    filename?: string;
    provider?: {
      name?: string;
    };
  };
  audio?: {
    link: string;
    provider?: {
      name?: string;
    };
  };
  video?: {
    link: string;
    caption?: string;
    provider?: {
      name?: string;
    };
  };
  location?: {
    latitude: number;
    longitude: number;
    name?: string;
    address?: string;
  };
}

export interface WhatsAppSendMessageResponse {
  messaging_product: string;
  contacts?: Array<{
    input: string;
    wa_id: string;
  }>;
  messages?: Array<{
    id: string;
  }>;
  error?: {
    message: string;
    type: string;
    code: number;
    error_data?: {
      details: string;
    };
    error_subcode?: number;
    fbtrace_id?: string;
  };
}

class WhatsAppService {
  private client: AxiosInstance;
  private baseURL: string;

  constructor() {
    this.baseURL = 'https://graph.facebook.com/v18.0';

    this.client = axios.create({
      baseURL: this.baseURL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.whatsapp.token}`,
      },
    });

    // Add response interceptor for logging
    this.client.interceptors.response.use(
      (response) => {
        logger.debug('WhatsApp API Response:', {
          status: response.status,
          url: response.config.url,
          data: response.data,
        });
        return response;
      },
      (error) => {
        logger.error('WhatsApp API Error:', {
          status: error.response?.status,
          url: error.config?.url,
          data: error.response?.data,
          message: error.message,
        });
        return Promise.reject(error);
      }
    );
  }

  /**
   * Verify webhook signature
   */
  verifyWebhook(requestBody: string, signature: string): boolean {
    try {
      const crypto = require('crypto');
      const expectedSignature = crypto
        .createHmac('sha256', config.whatsapp.verifyToken)
        .update(requestBody, 'utf8')
        .digest('hex');

      const expectedBuffer = Buffer.from(expectedSignature, 'hex');
      const providedBuffer = Buffer.from(signature, 'hex');

      return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
    } catch (error) {
      logger.error('Webhook signature verification failed:', error);
      return false;
    }
  }

  /**
   * Send text message
   */
  async sendTextMessage(to: string, text: string): Promise<WhatsAppSendMessageResponse> {
    const payload: WhatsAppSendMessageRequest = {
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: {
        body: text,
      },
    };

    const response = await this.client.post(
      `/${config.whatsapp.phoneNumberId}/messages`,
      payload
    );

    return response.data;
  }

  /**
   * Send template message
   */
  async sendTemplateMessage(
    to: string,
    templateName: string,
    languageCode: string = 'en',
    components?: WhatsAppSendMessageRequest['template']['components']
  ): Promise<WhatsAppSendMessageResponse> {
    const payload: WhatsAppSendMessageRequest = {
      messaging_product: 'whatsapp',
      to,
      type: 'template',
      template: {
        name: templateName,
        language: {
          code: languageCode,
        },
        components,
      },
    };

    const response = await this.client.post(
      `/${config.whatsapp.phoneNumberId}/messages`,
      payload
    );

    return response.data;
  }

  /**
   * Send location message
   */
  async sendLocationMessage(
    to: string,
    latitude: number,
    longitude: number,
    name?: string,
    address?: string
  ): Promise<WhatsAppSendMessageResponse> {
    const payload: WhatsAppSendMessageRequest = {
      messaging_product: 'whatsapp',
      to,
      type: 'location',
      location: {
        latitude,
        longitude,
        name,
        address,
      },
    };

    const response = await this.client.post(
      `/${config.whatsapp.phoneNumberId}/messages`,
      payload
    );

    return response.data;
  }

  /**
   * Send interactive button message
   */
  async sendInteractiveButtons(
    to: string,
    bodyText: string,
    buttons: Array<{
      type: 'reply';
      reply: {
        id: string;
        title: string;
      };
    }>
  ): Promise<WhatsAppSendMessageResponse> {
    const payload: WhatsAppSendMessageRequest = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: {
          text: bodyText,
        },
        action: {
          buttons,
        },
      },
    };

    const response = await this.client.post(
      `/${config.whatsapp.phoneNumberId}/messages`,
      payload
    );

    return response.data;
  }

  /**
   * Send interactive list message
   */
  async sendInteractiveList(
    to: string,
    bodyText: string,
    buttonText: string,
    sections: Array<{
      title: string;
      rows: Array<{
        id: string;
        title: string;
        description?: string;
      }>;
    }>
  ): Promise<WhatsAppSendMessageResponse> {
    const payload: WhatsAppSendMessageRequest = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: 'interactive',
      interactive: {
        type: 'list',
        body: {
          text: bodyText,
        },
        action: {
          button: buttonText,
          sections,
        },
      },
    };

    const response = await this.client.post(
      `/${config.whatsapp.phoneNumberId}/messages`,
      payload
    );

    return response.data;
  }

  /**
   * Mark message as read
   */
  async markAsRead(messageId: string): Promise<void> {
    const payload = {
      messaging_product: 'whatsapp',
      status: 'read',
      message_id: messageId,
    };

    await this.client.post(`/${config.whatsapp.phoneNumberId}/messages`, payload);
  }

  /**
   * Get message templates
   */
  async getMessageTemplates(): Promise<any> {
    const response = await this.client.get(
      `/${config.whatsapp.phoneNumberId}/message_templates`
    );

    return response.data;
  }

  /**
   * Process incoming webhook
   */
  processWebhook(payload: WhatsAppWebhookPayload): WhatsAppMessage[] {
    const messages: WhatsAppMessage[] = [];

    for (const entry of payload.entry) {
      for (const change of entry.changes) {
        if (change.value.messages) {
          messages.push(...change.value.messages);
        }
      }
    }

    return messages;
  }

  /**
   * Validate webhook payload
   */
  isValidWebhookPayload(payload: any): payload is WhatsAppWebhookPayload {
    return (
      payload &&
      payload.object === 'whatsapp_business_account' &&
      Array.isArray(payload.entry) &&
      payload.entry.length > 0
    );
  }
}

// Export singleton instance
export const whatsappService = new WhatsAppService();
export default WhatsAppService;

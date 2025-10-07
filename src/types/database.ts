/**
 * Database model interfaces for AGRIVI AI Engage
 */

// User Management
export interface User {
  id: string;
  phone_number: string;
  language_preference: 'en' | 'sn' | 'nd';
  location_district?: string;
  farm_size?: number;
  crops_grown?: string[];
  subscription_tier: 'free' | 'premium' | 'enterprise';
  subscription_expires_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface UserProfile {
  user_id: string;
  first_name?: string;
  last_name?: string;
  farm_location?: string;
  farm_coordinates?: {
    latitude: number;
    longitude: number;
  };
  primary_crop?: string;
  farming_experience?: 'beginner' | 'intermediate' | 'experienced';
  irrigation_method?: string;
  soil_type?: string;
  marketing_preferences?: string[];
}

// Conversations and Messages
export interface Conversation {
  id: string;
  user_id: string;
  channel: 'whatsapp' | 'sms' | 'web' | 'voice';
  status: 'active' | 'completed' | 'escalated' | 'abandoned';
  language: 'en' | 'sn' | 'nd';
  current_intent?: string;
  context_data?: Record<string, any>;
  created_at: Date;
  updated_at: Date;
  last_message_at: Date;
}

export interface Message {
  id: string;
  conversation_id: string;
  user_id: string;
  direction: 'inbound' | 'outbound';
  content: string;
  message_type: 'text' | 'image' | 'location' | 'audio' | 'document';
  metadata?: Record<string, any>;
  processed_at?: Date;
  delivery_status?: 'sent' | 'delivered' | 'read' | 'failed';
  created_at: Date;
}

// Products and Inventory
export interface Product {
  id: string;
  supplier_id: string;
  name: string;
  category: 'seeds' | 'fertilizers' | 'pesticides' | 'equipment' | 'other';
  description?: string;
  specifications?: Record<string, any>;
  price?: number;
  currency?: string;
  unit_of_measure?: string;
  availability_status: 'available' | 'limited' | 'out_of_stock' | 'discontinued';
  regions_available?: string[];
  images?: string[];
  created_at: Date;
  updated_at: Date;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  variant_name: string;
  specifications: Record<string, any>;
  price: number;
  sku?: string;
  stock_quantity?: number;
}

// Leads and Sales Pipeline
export interface Lead {
  id: string;
  user_id: string;
  product_interest?: string;
  intent_score: number;
  buying_stage: 'awareness' | 'interest' | 'consideration' | 'intent' | 'purchase' | 'loyalty';
  urgency_score: number;
  assigned_to?: string;
  status: 'new' | 'contacted' | 'qualified' | 'proposal' | 'negotiation' | 'closed_won' | 'closed_lost';
  source: 'whatsapp' | 'sms' | 'web' | 'referral' | 'advertising';
  estimated_value?: number;
  expected_close_date?: Date;
  converted_at?: Date;
  created_at: Date;
  updated_at: Date;
}

// Analytics and Reporting
export interface AnalyticsEvent {
  id: string;
  event_type: string;
  user_id?: string;
  session_id?: string;
  metadata?: Record<string, any>;
  ip_address?: string;
  user_agent?: string;
  created_at: Date;
}

// Weather and Market Data
export interface WeatherData {
  id: string;
  location: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
  temperature: number;
  humidity: number;
  wind_speed: number;
  weather_condition: string;
  forecast_date: Date;
  created_at: Date;
}

export interface MarketPrice {
  id: string;
  commodity: string;
  location: string;
  price_per_unit: number;
  unit: string;
  currency: string;
  price_date: Date;
  source: string;
  quality_grade?: string;
  created_at: Date;
}

// Knowledge Base
export interface KnowledgeArticle {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  language: 'en' | 'sn' | 'nd';
  difficulty_level: 'beginner' | 'intermediate' | 'advanced';
  published: boolean;
  view_count: number;
  helpful_votes: number;
  created_by?: string;
  created_at: Date;
  updated_at: Date;
}

// System Configuration
export interface SystemConfig {
  key: string;
  value: string;
  description?: string;
  category: string;
  is_encrypted: boolean;
  updated_by?: string;
  updated_at: Date;
}

// Audit and Logging
export interface AuditLog {
  id: string;
  table_name: string;
  record_id: string;
  operation: 'INSERT' | 'UPDATE' | 'DELETE';
  old_values?: Record<string, any>;
  new_values?: Record<string, any>;
  changed_by?: string;
  ip_address?: string;
  user_agent?: string;
  created_at: Date;
}

// Database query result types
export interface QueryResult<T> {
  rows: T[];
  rowCount: number;
  command: string;
  fields: any[];
}

export interface PaginationOptions {
  page: number;
  limit: number;
  offset?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

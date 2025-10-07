/**
 * Authentication types and interfaces
 */

export interface LoginCredentials {
  phone_number: string;
  password?: string; // For web admin login
}

export interface RegisterData {
  phone_number: string;
  language_preference?: 'en' | 'sn' | 'nd';
  location_district?: string;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: 'Bearer';
}

export type UserRole = 'user' | 'admin' | 'agent';

export interface JWTPayload {
  user_id: string;
  phone_number: string;
  subscription_tier: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export interface RefreshTokenData {
  refresh_token: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  user?: {
    id: string;
    phone_number: string;
    language_preference: string;
    subscription_tier: string;
    location_district?: string;
  };
  tokens?: AuthTokens;
}

export interface WhatsAppAuthData {
  phone_number: string;
  whatsapp_id?: string;
  profile_name?: string;
}

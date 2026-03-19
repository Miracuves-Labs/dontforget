import { CONFIG, getApiUrl } from '../config';

// API configuration
export const API_BASE_URL = CONFIG.API_BASE_URL;

export class ApiService {
  static async request(
    endpoint: string, 
    options: RequestInit = {}
  ): Promise<Response> {
    const url = `${API_BASE_URL}${endpoint}`;
    
    const defaultHeaders = {
      'Content-Type': 'application/json',
    };

    return fetch(url, {
      ...options,
      headers: {
        ...defaultHeaders,
        ...options.headers,
      },
    });
  }

  static async authenticatedRequest(
    endpoint: string,
    token: string,
    options: RequestInit = {}
  ): Promise<Response> {
    return this.request(endpoint, {
      ...options,
      headers: {
        'Authorization': `Bearer ${token}`,
        ...options.headers,
      },
    });
  }
}
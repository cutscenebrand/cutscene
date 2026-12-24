/**
 * API Utility for Cutscene
 * Handles dynamic base URL for development and production, as well as Static Mode for GitHub Pages.
 */

import { API_BASE_URL } from "../config";

let cachedStaticData: any = null;

async function getStaticData() {
  if (cachedStaticData) return cachedStaticData;
  try {
    const basePath = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.BASE_URL : '/';
    const cleanBase = basePath.endsWith('/') ? basePath.slice(0, -1) : basePath;
    const res = await fetch(`${cleanBase}/static-data.json`);
    if (res.ok) {
      cachedStaticData = await res.json();
      return cachedStaticData;
    }
  } catch (e) {
    console.error("Failed to fetch static data", e);
  }
  return null;
}

/** The shop's lists are asked for by nearly every page, so one answer serves them all for a minute. The dashboard always asks again. */
const KEPT = ["/api/products", "/api/collections"], FRESH = 60000, kept = new Map<string, { at: number; answer: Promise<any> }>();

export async function apiFetch(endpoint: string, options: any = {}): Promise<any> {
  if (options.method && options.method !== "GET") kept.clear();
  else if (KEPT.includes(endpoint) && !/^#\/(admin|telegram)/.test(window.location.hash)) {
    let have = kept.get(endpoint);
    if (!have || Date.now() - have.at > FRESH) {
      const answer = ask(endpoint, options);
      kept.set(endpoint, have = { at: Date.now(), answer });
      answer.catch(() => { if (kept.get(endpoint)?.answer === answer) kept.delete(endpoint); });
    }
    const list = await have.answer;
    return Array.isArray(list) ? [...list] : list;
  }
  return ask(endpoint, options);
}

async function ask(endpoint: string, options: any) {
  // 1. Static Mode Interception
  const isStaticMode = window.location.hostname.includes('github.io') || 
                      (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_STATIC_MODE === 'true');
  
  // Orders always go to the real server: it sets the prices and holds the bot token.
  const isOrder = endpoint.includes('/api/orders') && options.method && options.method !== 'GET';

  if (isStaticMode && !isOrder) {
    if (options.method && options.method !== 'GET') {
      console.warn(`[Static Mode] Intercepted mock ${options.method} request to ${endpoint}`);
      if (endpoint.includes('/api/analytics/track')) return { success: true };
      if (endpoint.includes('/api/auth')) return { token: "mock_token", user: { role: 'user' } };
      
      return { success: true, message: "Mocked response for static mode." };
    }

    const data = await getStaticData();
    if (data) {
      if (endpoint.includes('/api/products/search')) {
        const urlParams = new URLSearchParams(endpoint.split('?')[1] || "");
        const q = (urlParams.get('q') || "").toLowerCase();
        
        const productsMatch = data.products.filter((p: any) => 
          p.title?.toLowerCase().includes(q) || 
          p.description?.toLowerCase().includes(q) || 
          p.collection_name?.toLowerCase().includes(q)
        ).slice(0, 20);

        const collectionsMatch = data.collections.filter((c: any) => 
          (c.name?.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q)) &&
          c.status !== 'coming_soon'
        ).slice(0, 10);

        return { products: productsMatch, collections: collectionsMatch };
      }
      
      if (endpoint.includes('/api/products') && !endpoint.includes('/api/products/')) {
        return data.products;
      }
      if (endpoint.includes('/api/products/')) {
        const parts = endpoint.split('?')[0].split('/');
        const id = parts[parts.length - 1];
        if (id === 'reviews') return [];
        const prod = data.products.find((p:any) => p.id === id);
        if (prod) return prod;
        // else let it fall through or throw
      }
      if (endpoint.includes('/api/collections')) {
        return data.collections;
      }
      if (endpoint.includes('/api/settings')) {
        return data.settings || {};
      }
    } else {
      console.error("🚨 [Static Mode] CRITICAL: static-data.json is missing or failed to load. The app will appear empty.");
      // Return empty structures to avoid crashing the app
      if (endpoint.includes('/api/products') && !endpoint.includes('/api/products/')) return [];
      if (endpoint.includes('/api/collections')) return [];
      if (endpoint.includes('/api/settings')) return {};
    }
  }

  // 2. Clean up the endpoint
  let cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  
  // 3. Determine the final URL
  let url = "";
  if (endpoint.startsWith("http")) {
    url = endpoint;
  } else {
    // Ensure we don't have double slashes
    const baseUrl = API_BASE_URL.endsWith("/") ? API_BASE_URL.slice(0, -1) : API_BASE_URL;
    const path = cleanEndpoint.startsWith("/") ? cleanEndpoint : `/${cleanEndpoint}`;
    url = `${baseUrl}${path}`;
  }
  
  // 4. Prepare headers and body
  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  // Add token if exists
  const token = localStorage.getItem("cutscene_token");
  if (token && !headers.Authorization) {
    (headers as any).Authorization = `Bearer ${token}`;
  }

  const fetchOptions: RequestInit = {
    ...options,
    headers,
    // Use 'same-origin' if the URL is relative or matches current origin
    credentials: (url.startsWith("/") || url.startsWith(window.location.origin)) ? 'same-origin' : 'omit',
  };

  if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
    fetchOptions.body = JSON.stringify(options.body);
  }

  let response: Response | null = null;
  // A write that failed halfway may have been saved, so only reads are sent again.
  const isRead = !options.method || options.method === 'GET';
  let maxRetries = 4;
  let attempt = 0;

  while (attempt < maxRetries) {
    attempt++;
    try {
      response = await fetch(url, fetchOptions);

      const contentType = response.headers.get("content-type") || "";

      // Check if response is HTML indicating server is starting up or gateway/proxy error
      if (!contentType.includes("application/json")) {
        const text = await response.clone().text();
        if (text.includes("Starting Server") || (isRead && [502, 503, 504].includes(response.status))) {
          if (attempt < maxRetries) {
            console.warn(`[apiFetch] Server is starting or unavailable (attempt ${attempt}/${maxRetries}). Retrying in 1.5s...`);
            await new Promise(res => setTimeout(res, 1500));
            continue;
          }
        }
      }

      break;
    } catch (err) {
      if (isRead && attempt < maxRetries) {
        console.warn(`[apiFetch] Fetch network error (attempt ${attempt}/${maxRetries}). Retrying in 1.5s...`, err);
        await new Promise(res => setTimeout(res, 1500));
        continue;
      }
      throw err;
    }
  }

  if (!response) {
    throw new Error("Network request failed");
  }

  if (!response.ok) {
    let errorData: any;
    const contentType = response.headers.get("content-type");
    
    if (contentType && contentType.includes("application/json")) {
      try {
        errorData = await response.json();
      } catch (e) {
        errorData = { message: `API error: ${response.status}` };
      }
    } else {
      const text = await response.text();
      console.error(`[apiFetch] Non-JSON error response from ${url}:`, text.substring(0, 200));
      errorData = { message: `API error: ${response.status} ${response.statusText}` };
    }
    
    if (response.status === 400) {
      console.error(`[apiFetch] 400 Bad Request for ${url}:`, errorData);
    }
    
    throw Object.assign(new Error(errorData.message || `API error: ${response.status}`), { data: errorData, status: response.status });
  }

  const contentType = response.headers.get("content-type");
  if (!contentType || !contentType.includes("application/json")) {
    const text = await response.text();
    console.error(`[apiFetch] Expected JSON but got ${contentType} from ${url}:`, text.substring(0, 200));
    throw new Error(`Expected JSON response but got ${contentType || 'unknown'}`);
  }

  return response.json();
}

import { Request } from 'express';
import { env } from '../config/env';

const normalizeOrigin = (value: string): string => value.trim().replace(/\/$/, '');

const parseOrigin = (raw?: unknown): string | null => {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
};

export const isAllowedOrigin = (origin: string): boolean => {
  const normalized = normalizeOrigin(origin);
  const configured = [
    ...env.CLIENT_URL.split(','),
    ...env.FRONTEND_URL.split(','),
    ...env.SOCKET_CORS_ORIGIN.split(','),
  ]
    .map(normalizeOrigin)
    .filter(Boolean);

  if (configured.includes('*') || configured.includes(normalized)) return true;
  if (/^https:\/\/.*\.vercel\.app$/.test(normalized)) return true;
  if (/^http:\/\/localhost:\d+$/.test(normalized) || /^http:\/\/127\.0\.0\.1:\d+$/.test(normalized)) {
    return true;
  }
  return false;
};

/**
 * Resolve the frontend origin that initiated the request so Cashfree redirects
 * back to the active host (e.g. Vercel deployment or local dev server).
 */
export const resolveFrontendOrigin = (req: Request): string => {
  const candidates = [
    parseOrigin(req.get('origin')),
    parseOrigin(req.get('referer')),
    parseOrigin(req.body?.returnOrigin),
  ];

  for (const candidate of candidates) {
    if (candidate && isAllowedOrigin(candidate)) {
      return candidate;
    }
  }

  return normalizeOrigin(env.FRONTEND_URL || 'http://localhost:5173');
};

/**
 * Resolve the public backend origin for Cashfree webhook callbacks.
 */
export const resolveBackendOrigin = (req: Request): string => {
  const configured = normalizeOrigin(env.BACKEND_URL || '');
  if (configured && !configured.includes('localhost') && !configured.includes('127.0.0.1')) {
    return configured;
  }

  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const forwardedHost = req.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || req.get('host');
  if (host) {
    const proto = forwardedProto || req.protocol || 'https';
    return `${proto}://${host}`;
  }

  return configured || 'http://localhost:5001';
};

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveBackendOrigin = exports.resolveFrontendOrigin = exports.isAllowedOrigin = void 0;
const env_1 = require("../config/env");
const normalizeOrigin = (value) => value.trim().replace(/\/$/, '');
const parseOrigin = (raw) => {
    if (typeof raw !== 'string' || !raw.trim())
        return null;
    try {
        const parsed = new URL(raw.trim());
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
            return null;
        return parsed.origin;
    }
    catch {
        return null;
    }
};
const isAllowedOrigin = (origin) => {
    const normalized = normalizeOrigin(origin);
    const configured = [
        ...env_1.env.CLIENT_URL.split(','),
        ...env_1.env.FRONTEND_URL.split(','),
        ...env_1.env.SOCKET_CORS_ORIGIN.split(','),
    ]
        .map(normalizeOrigin)
        .filter(Boolean);
    if (configured.includes('*') || configured.includes(normalized))
        return true;
    if (/^https:\/\/.*\.vercel\.app$/.test(normalized))
        return true;
    if (/^http:\/\/localhost:\d+$/.test(normalized) || /^http:\/\/127\.0\.0\.1:\d+$/.test(normalized)) {
        return true;
    }
    return false;
};
exports.isAllowedOrigin = isAllowedOrigin;
/**
 * Resolve the frontend origin that initiated the request so Cashfree redirects
 * back to the active host (e.g. Vercel deployment or local dev server).
 */
const resolveFrontendOrigin = (req) => {
    const candidates = [
        parseOrigin(req.get('origin')),
        parseOrigin(req.get('referer')),
        parseOrigin(req.body?.returnOrigin),
    ];
    for (const candidate of candidates) {
        if (candidate && (0, exports.isAllowedOrigin)(candidate)) {
            return candidate;
        }
    }
    return normalizeOrigin(env_1.env.FRONTEND_URL || 'http://localhost:5173');
};
exports.resolveFrontendOrigin = resolveFrontendOrigin;
/**
 * Resolve the public backend origin for Cashfree webhook callbacks.
 */
const resolveBackendOrigin = (req) => {
    const configured = normalizeOrigin(env_1.env.BACKEND_URL || '');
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
exports.resolveBackendOrigin = resolveBackendOrigin;
//# sourceMappingURL=origins.js.map
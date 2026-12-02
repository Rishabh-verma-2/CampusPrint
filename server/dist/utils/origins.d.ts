import { Request } from 'express';
export declare const isAllowedOrigin: (origin: string) => boolean;
/**
 * Resolve the frontend origin that initiated the request so Cashfree redirects
 * back to the active host (e.g. Vercel deployment or local dev server).
 */
export declare const resolveFrontendOrigin: (req: Request) => string;
/**
 * Resolve the public backend origin for Cashfree webhook callbacks.
 */
export declare const resolveBackendOrigin: (req: Request) => string;
//# sourceMappingURL=origins.d.ts.map
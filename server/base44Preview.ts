import { createClient } from '@base44/sdk';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

// Development/preview middleware only. A deployed static build needs an
// authenticated backend implementing this same read-only endpoint.
export function base44Preview(token?: string): Plugin {
    let pending: Promise<unknown> | null = null;
    const handler = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        if (req.url?.split('?')[0] !== '/api/base44/floor-plans') return next();
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        const respond = (status: number, body: unknown) => { res.statusCode = status; res.end(JSON.stringify(body)); };
        if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return respond(405, { error: 'Method not allowed.' }); }
        // Require a same-origin browser request; never enable CORS for this route.
        if (req.headers['x-mosaic-preview'] !== '1' || (req.headers.origin && req.headers.origin !== `http://${req.headers.host}` && req.headers.origin !== `https://${req.headers.host}`)) return respond(403, { error: 'Use the admin floor-plan preview to fetch records.' });
        if (!token) return respond(503, { error: 'Configure BASE44_ACCESS_TOKEN on the server and restart it to enable fetching.' });
        try {
            if (!pending) {
                const client = createClient({ appId: '6a753a674c4cc993fb2a2cbb', token });
                pending = client.entities.FloorPlan.list().finally(() => { pending = null; });
            }
            let timer: ReturnType<typeof setTimeout>;
            const records = await Promise.race([pending, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), 25000); })]).finally(() => clearTimeout(timer));
            if (!Array.isArray(records)) return respond(502, { error: 'Base44 returned an unexpected response.' });
            return respond(200, records);
        } catch (error) {
            // Never return SDK errors, request headers, or upstream bodies: they
            // may contain credentials or other private application information.
            const status = (error as { status?: number; statusCode?: number }).status ?? (error as { statusCode?: number }).statusCode;
            if ((error as { data?: unknown }).data === 'Domain forbidden') return respond(502, { error: 'The environment network policy blocks Base44. Allow base44.app in environment settings, then retry.' });
            if (status === 401 || status === 403) return respond(502, { error: 'Base44 rejected access. Check the server token and its FloorPlan permissions.' });
            if (status === 429) return respond(503, { error: 'Base44 rate limit reached. Please try again later.' });
            return respond(502, { error: 'Unable to reach Base44. Check server connectivity and try again.' });
        }
    };
    return {
        name: 'base44-floor-plan-preview',
        configureServer(server) { server.middlewares.use(handler); },
        configurePreviewServer(server) { server.middlewares.use(handler); },
    };
}

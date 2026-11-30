import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import * as fs from 'fs';
import * as path from 'path';

const ALLOWED_ASSETS = new Set(['swagger-ui.css', 'swagger-ui-bundle.js', 'swagger-ui-standalone-preset.js']);

const CONTENT_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
};

// Resolve from an exported asset path instead of package.json to avoid subpath export issues.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const swaggerUiDistDir = path.dirname(require.resolve('swagger-ui-dist/swagger-ui.css'));

async function swaggerUiAsset(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const assetName = request.params['asset'];

  if (!assetName || !ALLOWED_ASSETS.has(assetName)) {
    return { status: 404, body: 'Not found' };
  }

  const assetPath = path.join(swaggerUiDistDir, assetName);

  try {
    const content = fs.readFileSync(assetPath, 'utf8');
    const contentType = CONTENT_TYPES[path.extname(assetName)] ?? 'application/octet-stream';

    return {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600',
      },
      body: content,
    };
  } catch (error) {
    context.error(`Error serving swagger UI asset ${assetName}:`, error);
    return { status: 404, body: 'Not found' };
  }
}

app.http('SwaggerUiAsset', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'docs/{asset}',
  handler: swaggerUiAsset,
});

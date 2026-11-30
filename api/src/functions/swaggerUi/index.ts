import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';

const SWAGGER_UI_HTML = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Magic Performance API – Swagger UI</title>
    <link rel="stylesheet" type="text/css" href="/api/docs/swagger-ui.css" />
    <style>
      body { margin: 0; padding: 0; }
      .topbar { display: none; }
    </style>
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="/api/docs/swagger-ui-bundle.js"></script>
    <script src="/api/docs/swagger-ui-standalone-preset.js"></script>
    <script>
      window.onload = function () {
        SwaggerUIBundle({
          url: '/api/docs/openapi.json',
          dom_id: '#swagger-ui',
          deepLinking: true,
          presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
          plugins: [SwaggerUIBundle.plugins.DownloadUrl],
          layout: 'StandaloneLayout',
        });
      };
    </script>
  </body>
</html>`;

async function swaggerUi(_request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  context.log('GET /api/docs');

  return {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      // CSP: all assets (scripts, styles, images, fonts, XHR) restricted to
      // same origin.  'unsafe-inline' is required for Swagger UI's inline
      // initialisation script and the topbar-hide style block.
      'Content-Security-Policy':
        "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self' data:;",
    },
    body: SWAGGER_UI_HTML,
  };
}

app.http('SwaggerUi', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'docs',
  handler: swaggerUi,
});

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { openapiSpec } from '../../openapi';

async function swaggerDocs(_request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  context.log('GET /api/docs/openapi.json');

  return {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
    body: JSON.stringify(openapiSpec),
  };
}

app.http('SwaggerDocs', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'docs/openapi.json',
  handler: swaggerDocs,
});

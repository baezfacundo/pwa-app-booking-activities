import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { getCorsHeaders } from '../../shared/cors';

async function handleOptions(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const origin = request.headers.get('origin');
  context.log(`OPTIONS /${request.params['path'] ?? ''}`);

  return {
    status: 200,
    headers: getCorsHeaders(origin),
    body: '',
  };
}

app.http('HandleOptions', {
  methods: ['OPTIONS'],
  authLevel: 'anonymous',
  route: '{*path}',
  handler: handleOptions,
});

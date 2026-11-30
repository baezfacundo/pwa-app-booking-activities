/**
 * Mock for @azure/functions module.
 * Captures handlers registered via app.http() so tests can retrieve them.
 */

const handlers = new Map<string, Function>();

export const app = {
  http: jest.fn((name: string, config: { handler: Function }) => {
    handlers.set(name, config.handler);
  }),
};

export function getHandler(name: string): Function {
  const handler = handlers.get(name);
  if (!handler) {
    throw new Error(`No handler registered for '${name}'. Make sure the endpoint module is imported.`);
  }
  return handler;
}

export function clearHandlers(): void {
  handlers.clear();
}

// Type stubs — runtime no-ops, only needed for TypeScript compilation
export type HttpRequest = any;
export type HttpResponseInit = any;
export type InvocationContext = any;
export type Cookie = any;

'use strict';

const swaggerJsdoc = require('swagger-jsdoc');
const fs = require('fs');
const path = require('path');

const options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Magic Performance API',
      description: 'REST API for the Magic Performance App – a fitness class booking and scheduling system.',
      version: '1.0.0',
    },
    servers: [
      {
        url: '/api',
        description: 'Azure Functions API (relative)',
      },
    ],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'auth_token',
          description: 'JWT access token set as an HttpOnly cookie after login.',
        },
      },
      parameters: {
        UserId: {
          in: 'path',
          name: 'userId',
          required: true,
          schema: { type: 'string', example: '550e8400-e29b-41d4-a716-446655440000' },
          description: 'UUID of the target user',
        },
      },
      schemas: {
        SuccessResponse: {
          type: 'object',
          properties: {
            data: { description: 'Response payload' },
            timestamp: { type: 'string', format: 'date-time', example: '2025-01-20T09:00:00.000Z' },
            version: { type: 'string', example: '1.0.0' },
          },
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            error: { type: 'string', example: 'Validation failed' },
            timestamp: { type: 'string', format: 'date-time', example: '2025-01-20T09:00:00.000Z' },
            details: { description: 'Additional error details (optional)' },
          },
        },
        CreateUserRequest: {
          type: 'object',
          required: ['email', 'password', 'firstName', 'lastName'],
          properties: {
            email: { type: 'string', format: 'email', example: 'john.doe@example.com' },
            password: { type: 'string', format: 'password', minLength: 6, example: 'secret123' },
            firstName: { type: 'string', maxLength: 50, example: 'John' },
            lastName: { type: 'string', maxLength: 50, example: 'Doe' },
            birthDate: { type: 'string', format: 'date', example: '1990-05-15' },
            avatarUrl: { type: 'string', format: 'uri', example: 'https://example.com/avatar.jpg' },
            weeklyLimit: { type: 'integer', minimum: 0, maximum: 100, default: 2, example: 3 },
            role: { type: 'string', enum: ['admin', 'member'], default: 'member', description: 'Admin only' },
          },
        },
        UpdateProfileRequest: {
          type: 'object',
          properties: {
            firstName: { type: 'string', maxLength: 50, example: 'Jane' },
            lastName: { type: 'string', maxLength: 50, example: 'Smith' },
            birthDate: { type: 'string', format: 'date', example: '1992-03-22' },
            avatarUrl: { type: 'string', format: 'uri', example: 'https://example.com/new-avatar.jpg' },
            weeklyLimit: { type: 'integer', minimum: 0, maximum: 100, example: 4 },
            role: { type: 'string', enum: ['admin', 'member'], description: 'Admin only' },
          },
        },
        ScheduleEntry: {
          type: 'object',
          required: ['day', 'time'],
          properties: {
            day: {
              type: 'string',
              enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
              example: 'monday',
            },
            time: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$', example: '09:00' },
          },
        },
        UpdateScheduleRequest: {
          type: 'object',
          required: ['defaultSchedule'],
          properties: {
            defaultSchedule: {
              type: 'array',
              items: { $ref: '#/components/schemas/ScheduleEntry' },
              example: [{ day: 'monday', time: '09:00' }, { day: 'wednesday', time: '18:00' }],
            },
            weeklyLimit: { type: 'integer', minimum: 0, maximum: 100, example: 3 },
          },
        },
        ChangePasswordRequest: {
          type: 'object',
          required: ['newPassword'],
          properties: {
            currentPassword: { type: 'string', format: 'password', example: 'oldSecret123' },
            newPassword: { type: 'string', format: 'password', minLength: 6, example: 'newSecret456' },
          },
        },
        CreateMovementRequest: {
          type: 'object',
          required: ['userId', 'movementType', 'fromSlot'],
          properties: {
            userId: { type: 'string', example: '550e8400-e29b-41d4-a716-446655440000' },
            movementType: { type: 'string', enum: ['enroll', 'cancel'], example: 'enroll' },
            fromSlot: {
              type: 'string',
              pattern: '^\\d{4}-\\d{2}-\\d{2}\\|([01]\\d|2[0-3]):[0-5]\\d$',
              example: '2025-01-20|09:00',
              description: 'Slot identifier in YYYY-MM-DD|HH:MM format',
            },
          },
        },
        CreateExceptionRequest: {
          type: 'object',
          required: ['date', 'exceptionType'],
          properties: {
            date: { type: 'string', format: 'date', example: '2025-12-25' },
            exceptionType: { type: 'string', enum: ['cancel', 'extra'], example: 'cancel' },
            reason: { type: 'string', example: 'Public holiday' },
            timeSlots: {
              type: 'array',
              items: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' },
              example: ['09:00', '10:00'],
              description: 'Required when exceptionType is "extra"',
            },
          },
        },
        UpdateWeeklySlotsRequest: {
          type: 'object',
          required: ['availableSlots'],
          properties: {
            availableSlots: {
              type: 'object',
              additionalProperties: {
                type: 'array',
                items: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' },
              },
              example: {
                monday: ['09:00', '10:00', '18:00'],
                wednesday: ['09:00', '18:00'],
                friday: ['07:00', '18:00'],
              },
            },
          },
        },
        CreateNotificationRequest: {
          type: 'object',
          required: ['date', 'message', 'type'],
          properties: {
            date: { type: 'string', format: 'date', example: '2025-01-20' },
            message: { type: 'string', example: 'Class cancelled today due to maintenance.' },
            type: {
              type: 'string',
              enum: ['announcement', 'cancel', 'extra-class'],
              example: 'announcement',
            },
          },
        },
        PushSubscriptionRequest: {
          type: 'object',
          required: ['endpoint', 'keys'],
          properties: {
            endpoint: { type: 'string', format: 'uri', example: 'https://push.example.com/sub/abc123' },
            keys: {
              type: 'object',
              required: ['p256dh', 'auth'],
              properties: {
                p256dh: { type: 'string', example: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlqHgx...' },
                auth: { type: 'string', example: 'tBHItJI5svbpez7KI4CCXg==' },
              },
            },
          },
        },
        DeletePushSubscriptionRequest: {
          type: 'object',
          required: ['endpoint'],
          properties: {
            endpoint: { type: 'string', format: 'uri', example: 'https://push.example.com/sub/abc123' },
          },
        },
      },
      responses: {
        BadRequest: {
          description: 'Bad request – invalid input',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
        },
        Unauthorized: {
          description: 'Unauthorized – missing or invalid authentication',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
        },
        Forbidden: {
          description: 'Forbidden – insufficient permissions',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
        },
        NotFound: {
          description: 'Not found',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
        },
        Conflict: {
          description: 'Conflict – resource already exists or business rule violation',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
        },
        InternalServerError: {
          description: 'Internal server error',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
        },
      },
    },
    security: [{ cookieAuth: [] }],
    tags: [
      { name: 'Authentication', description: 'Login, logout, and token refresh' },
      { name: 'Users', description: 'User management' },
      { name: 'Bookings', description: 'View user bookings' },
      { name: 'User Movements', description: 'Enroll or cancel individual time slots' },
      { name: 'Schedules', description: 'Daily schedule templates' },
      { name: 'Settings', description: 'Weekly slot configuration' },
      { name: 'Roster', description: 'Weekly roster enrollment counts' },
      { name: 'Exceptions', description: 'Schedule exceptions (cancellations / extra slots)' },
      { name: 'Notifications', description: 'Date-based notifications' },
      { name: 'PushNotifications', description: 'Web Push subscription management' },
    ],
  },
  apis: [path.join(__dirname, '../src/functions/**/*.ts').replace(/\\/g, '/')],
};

const spec = swaggerJsdoc(options);

const outputPath = path.join(__dirname, '../src/openapi.ts');
const content = `// AUTO-GENERATED by scripts/generate-swagger.cjs – do not edit manually.
// Run \`npm run generate-swagger\` to regenerate.
/* eslint-disable */
// @ts-nocheck
export const openapiSpec = ${JSON.stringify(spec, null, 2)} as const;
`;

fs.writeFileSync(outputPath, content, 'utf8');
console.log(`OpenAPI specification written to ${outputPath}`);

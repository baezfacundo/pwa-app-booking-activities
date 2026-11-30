/**
 * @openapi
 * /users/{userId}/avatar/upload-url:
 *   post:
 *     tags: [Users]
 *     summary: Get a pre-signed URL for avatar upload
 *     description: Returns a SAS URL for direct upload to Azure Blob Storage. Own account or admin.
 *     parameters:
 *       - $ref: '#/components/parameters/UserId'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fileName, contentType]
 *             properties:
 *               fileName:
 *                 type: string
 *                 example: avatar.jpg
 *               contentType:
 *                 type: string
 *                 enum: [image/jpeg, image/jpg, image/png, image/webp, image/gif]
 *                 example: image/jpeg
 *     responses:
 *       200:
 *         description: Upload URL generated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { BlobSASPermissions, generateBlobSASQueryParameters, SASProtocol, StorageSharedKeyCredential } from '@azure/storage-blob';
import { v4 as uuidv4 } from 'uuid';
import { requireAuth } from '../../shared/authMiddleware';
import { createErrorResponse, createSuccessResponse } from '../../shared/responses';
import { sanitizeString } from '../../shared/validation';
import { settings } from '../../shared/settings';

const ALLOWED_AVATAR_CONTENT_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const FILE_EXTENSION_BY_CONTENT_TYPE: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

function resolveBlobExtension(contentType: string): string {
  return FILE_EXTENSION_BY_CONTENT_TYPE[contentType] ?? '.bin';
}

async function getAvatarUploadUrl(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  return requireAuth(request, context, async (req, ctx, userInfo) => {
    const origin = req.headers.get('origin');
    const id = req.params['userId'];

    if (!id) {
      return createErrorResponse('El ID de usuario es obligatorio', 400, null, origin);
    }

    if (userInfo.user_id !== id && userInfo.role !== 'admin') {
      return createErrorResponse('Acceso denegado', 403, 'Solo puedes subir tu propio avatar', origin);
    }

    if (!settings.isAvatarUploadConfigured()) {
      return createErrorResponse('La carga de avatar no está configurada', 500, 'Falta la configuración de Azure Storage', origin);
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json() as Record<string, unknown>;
    } catch {
      return createErrorResponse('Formato JSON inválido', 400, null, origin);
    }

    const fileName = sanitizeString(body['fileName'] as string, 255);
    const contentType = sanitizeString(body['contentType'] as string, 100).toLowerCase();

    if (!fileName) {
      return createErrorResponse('El nombre de archivo es obligatorio', 400, null, origin);
    }

    if (!contentType) {
      return createErrorResponse('El tipo de contenido es obligatorio', 400, null, origin);
    }

    if (!ALLOWED_AVATAR_CONTENT_TYPES.has(contentType)) {
      return createErrorResponse('Tipo de archivo de avatar no soportado', 400, 'Solo se permiten imágenes JPG, PNG, WEBP y GIF', origin);
    }

    try {
      const sharedKeyCredential = new StorageSharedKeyCredential(
        settings.AZURE_STORAGE_ACCOUNT_NAME,
        settings.AZURE_STORAGE_ACCOUNT_KEY
      );

      const blobExtension = resolveBlobExtension(contentType);
      const blobName = `users/${id}/${uuidv4()}${blobExtension}`;
      const startsOn = new Date(Date.now() - 60_000);
      const expiresOn = new Date(Date.now() + settings.AVATAR_UPLOAD_SAS_EXPIRATION_MINUTES * 60_000);
      const sasToken = generateBlobSASQueryParameters({
        containerName: settings.AZURE_STORAGE_AVATARS_CONTAINER,
        blobName,
        permissions: BlobSASPermissions.parse('cw'),
        startsOn,
        expiresOn,
        protocol: SASProtocol.Https,
      }, sharedKeyCredential).toString();

      const blobUrl = `https://${settings.AZURE_STORAGE_ACCOUNT_NAME}.blob.core.windows.net/${settings.AZURE_STORAGE_AVATARS_CONTAINER}/${blobName}`;
      const uploadUrl = `${blobUrl}?${sasToken}`;

      ctx.log(`Generated avatar upload URL for user ${id}`);
      return createSuccessResponse({
        uploadUrl,
        blobUrl,
        expiresOn: expiresOn.toISOString(),
      }, 200, origin);
    } catch (error) {
      ctx.error(`Error generating avatar upload URL for user ${id}:`, error);
      return createErrorResponse('Error al generar la URL de carga del avatar', 500, null, origin);
    }
  });
}

app.http('GetAvatarUploadUrl', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'users/{userId}/avatar/upload-url',
  handler: getAvatarUploadUrl,
});
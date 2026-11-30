import { apiService } from './apiService';
import { consoleLog } from "../helpers/consoleLogger";
import { LogType } from "../helpers/constants";

type ApiDataResponse<T> = {
  data: T;
  timestamp: string;
  version?: string;
};

type AvatarUploadUrlResponse = {
  uploadUrl: string;
  blobUrl: string;
  expiresOn: string;
};

export class BlobService {
  static async requestAvatarUploadUrl(id: string, file: File): Promise<AvatarUploadUrlResponse> {
    const response = await apiService.post<ApiDataResponse<AvatarUploadUrlResponse>, { fileName: string; contentType: string }>(
      `/users/${id}/avatar/upload-url`,
      {
        fileName: file.name,
        contentType: file.type,
      }
    );

    return response.data;
  }

  static async uploadToSignedUrl(uploadUrl: string, file: File): Promise<void> {
    try {
      const response = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'x-ms-blob-type': 'BlockBlob',
          'Content-Type': file.type,
        },
        body: file,
      });

      if (!response.ok) {
        throw new Error(`Avatar upload failed with status ${response.status}`);
      }
    } catch (error) {
      consoleLog(LogType.ERROR, "Error uploading file", error);
      throw error;
    }
  };

  static async uploadUserAvatar(id: string, file: File): Promise<string> {
    const { uploadUrl, blobUrl } = await this.requestAvatarUploadUrl(id, file);
    await this.uploadToSignedUrl(uploadUrl, file);
    return blobUrl;
  }
}

export default BlobService;

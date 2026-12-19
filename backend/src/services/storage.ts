import { HttpError } from '../lib/http';

// 150 KB JPEG binary -> ~200 KB base64; allow small header overhead safely under DynamoDB 400 KB limit.
export const MAX_IMAGE_DATA_URL_CHARS = 220_000;

export interface StorageAdapter {
  storeImage(imageData?: string): string | undefined;
}

export class DynamoDataUrlStorageAdapter implements StorageAdapter {
  storeImage(imageData?: string): string | undefined {
    if (!imageData) return undefined;
    const trimmed = imageData.trim();
    if (!trimmed) return undefined;
    if (!trimmed.startsWith('data:image/jpeg;base64,')) {
      throw new HttpError(400, 'Image must be a compressed JPEG data URL (data:image/jpeg;base64,...).', 'INVALID_IMAGE');
    }
    if (trimmed.length > MAX_IMAGE_DATA_URL_CHARS) {
      throw new HttpError(400, 'Compressed image exceeds the 150 KB limit.', 'IMAGE_TOO_LARGE');
    }
    return trimmed;
  }
}

export const storageAdapter: StorageAdapter = new DynamoDataUrlStorageAdapter();

import { StreamableFile } from '@nestjs/common';
import type { Response } from 'express';

type PhotoFile = { bytes: Buffer; contentType: string };

export function sendPhoto(response: Response, { bytes, contentType }: PhotoFile) {
  response.set({
    'Cache-Control': 'private, max-age=3600',
    // Should a browser ever treat the file as a page, it can run nothing.
    'Content-Security-Policy': "default-src 'none'; sandbox",
  });
  return new StreamableFile(bytes, { type: contentType, length: bytes.length });
}

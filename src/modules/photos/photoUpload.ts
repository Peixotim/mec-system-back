import {
  applyDecorators,
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  PayloadTooLargeException,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';

export const photoField = 'photo';

const maxPhotoBytes = 5 * 1024 * 1024;

@Catch(PayloadTooLargeException)
class PhotoTooLargeFilter implements ExceptionFilter {
  catch(_: PayloadTooLargeException, host: ArgumentsHost) {
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(413)
      .json({ error: 'A foto passa de 5 MB.' });
  }
}

// One file and the kind, held in memory, and nothing else.
export const PhotoUpload = () =>
  applyDecorators(
    UseInterceptors(
      FileInterceptor(photoField, {
        limits: { fileSize: maxPhotoBytes, files: 1, fields: 1, fieldSize: 100, parts: 2 },
      }),
    ),
    UseFilters(PhotoTooLargeFilter),
  );

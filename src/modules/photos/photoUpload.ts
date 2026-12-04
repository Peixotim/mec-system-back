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

type UploadRules = { field: string; fields: number; maxBytes: number; tooLarge: string };

function tooLargeFilter(message: string) {
  @Catch(PayloadTooLargeException)
  class TooLargeFilter implements ExceptionFilter {
    catch(_: PayloadTooLargeException, host: ArgumentsHost) {
      host.switchToHttp().getResponse<Response>().status(413).json({ error: message });
    }
  }
  return TooLargeFilter;
}

// One file and a few short fields, held in memory, and nothing else.
const upload = ({ field, fields, maxBytes, tooLarge }: UploadRules) =>
  applyDecorators(
    UseInterceptors(
      FileInterceptor(field, {
        limits: { fileSize: maxBytes, files: 1, fields, fieldSize: 200, parts: fields + 1 },
      }),
    ),
    UseFilters(tooLargeFilter(tooLarge)),
  );

const photo = { field: 'photo', maxBytes: 5 * 1024 * 1024, tooLarge: 'A foto passa de 5 MB.' };

export const PhotoUpload = (fields = 1) => upload({ ...photo, fields });

export const SignatureUpload = () =>
  upload({
    field: 'signature',
    fields: 2,
    maxBytes: 500 * 1024,
    tooLarge: 'A assinatura ficou grande demais. Assine de novo.',
  });

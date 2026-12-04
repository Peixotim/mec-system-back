import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { DomainError } from '../common/errors/domainError.js';
import { imageTypes, type ImageExtension } from './sniffImage.js';

// Private files, only ever delivered through the API.
export abstract class Storage {
  abstract put(key: string, bytes: Buffer, contentType: string): Promise<void>;
  abstract get(key: string): Promise<Buffer | null>;
  abstract remove(keys: string[]): Promise<void>;

  // Stores a checked image under a name nobody can guess.
  async keep(bytes: Buffer, extension: ImageExtension) {
    const key = `${randomUUID()}.${extension}`;
    try {
      await this.put(key, bytes, imageTypes[extension]);
    } catch (cause) {
      throw new DomainError('Não foi possível guardar a foto. Tente de novo.', 502, { cause });
    }
    return key;
  }

  // Cleaning up must not undo what is already recorded; a leftover file is only logged.
  async discard(keys: string[]) {
    try {
      await this.remove(keys);
    } catch (error) {
      new Logger('Storage').error(
        `Files left behind: ${keys.join(', ')}\n${error instanceof Error ? error.stack : String(error)}`,
      );
    }
  }
}

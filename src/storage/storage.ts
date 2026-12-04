import { Logger } from '@nestjs/common';

// Private files, only ever delivered through the API.
export abstract class Storage {
  abstract put(key: string, bytes: Buffer, contentType: string): Promise<void>;
  abstract get(key: string): Promise<Buffer | null>;
  abstract remove(keys: string[]): Promise<void>;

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

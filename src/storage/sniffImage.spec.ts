import { sniffImage } from './sniffImage.js';

const bytes = (...values: number[]) => Buffer.from([...values, 0, 0, 0, 0]);

describe('sniffImage', () => {
  it.each([
    ['jpg', bytes(0xff, 0xd8, 0xff)],
    ['png', bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)],
    ['webp', Buffer.from('RIFF\0\0\0\0WEBPVP8 ')],
  ])('recognises %s by its first bytes', (extension, content) => {
    expect(sniffImage(content)).toBe(extension);
  });

  it.each([
    ['text', Buffer.from('<svg onload=alert(1)>')],
    ['gif', Buffer.from('GIF89a')],
    ['another RIFF file', Buffer.from('RIFF\0\0\0\0WAVEfmt ')],
    ['nothing', Buffer.alloc(0)],
  ])('refuses %s', (_, content) => {
    expect(sniffImage(content)).toBeNull();
  });
});

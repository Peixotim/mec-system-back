import { randomInt } from 'node:crypto';

export const accessCodeLength = 6;

export const generateAccessCode = () =>
  String(randomInt(10 ** accessCodeLength)).padStart(accessCodeLength, '0');

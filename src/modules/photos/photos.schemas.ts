import { z } from 'zod';
import { photoKinds } from './photo.entity.js';

export const photoSchema = z.object({ kind: z.enum(photoKinds, 'Escolha antes ou depois.') });

export type PhotoInput = z.infer<typeof photoSchema>;

import { ApiBody } from '@nestjs/swagger';
import { z } from 'zod';

type BodySchema = Extract<Parameters<typeof ApiBody>[0], { schema: unknown }>['schema'];

const jsonSchema = (schema: z.ZodType) =>
  z.toJSONSchema(schema, { io: 'input', target: 'openapi-3.0' }) as BodySchema;

// For the routes that read a raw body: documents it from the same schemas that check it.
export const ApiZodBody = (...alternatives: z.ZodType[]) =>
  ApiBody({ schema: { oneOf: alternatives.map(jsonSchema) } });

import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import { z } from 'zod';

type BodySchema = Extract<Parameters<typeof ApiBody>[0], { schema: unknown }>['schema'];

const jsonSchema = (schema: z.ZodType) =>
  z.toJSONSchema(schema, { io: 'input', target: 'openapi-3.0' }) as BodySchema;

// For the routes that read a raw body: documents it from the same schemas that check it.
export const ApiZodBody = (...alternatives: z.ZodType[]) =>
  ApiBody({ schema: { oneOf: alternatives.map(jsonSchema) } });

type FormFields = Record<string, { type: string; format?: string; enum?: string[] }>;

// A multipart form carrying one file and some text fields.
export const ApiFileForm = (file: string, fields: FormFields) =>
  applyDecorators(
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: {
        type: 'object',
        properties: { [file]: { type: 'string', format: 'binary' }, ...fields },
      } as BodySchema,
    }),
  );

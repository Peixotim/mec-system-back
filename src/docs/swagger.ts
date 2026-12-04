import { PATH_METADATA } from '@nestjs/common/constants.js';
import { MetadataScanner, ModulesContainer, Reflector } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import { AccessRule } from '../common/access/access.decorators.js';
import { examples } from './examples.js';

const introduction = `Para testar as rotas, entre por uma das rotas de login: os cookies da sessão
ficam no navegador e as demais rotas passam a responder conforme o papel de quem entrou.`;

const operationId = (controller: string, method: string) => `${controller}.${method}`;

// Who may call each operation, read from the same rule the guard enforces.
function accessByOperation(app: NestExpressApplication) {
  const reflector = new Reflector();
  const scanner = new MetadataScanner();
  const access = new Map<string, string>();
  const controllers = [...app.get(ModulesContainer).values()].flatMap((module) => [
    ...module.controllers.values(),
  ]);
  for (const { metatype } of controllers) {
    const type = metatype as { name: string; prototype: Record<string, () => unknown> };
    for (const name of scanner.getAllMethodNames(type.prototype)) {
      const handler = type.prototype[name];
      if (Reflect.getMetadata(PATH_METADATA, handler) === undefined) continue;
      const rule = reflector.getAllAndOverride(AccessRule, [handler, metatype!]);
      if (!rule) continue;
      access.set(
        operationId(type.name, name),
        rule.kind === 'permission' ? rule.permission : rule.kind,
      );
    }
  }
  return access;
}

type Operation = {
  operationId?: string;
  description?: string;
  requestBody?: { content?: Record<string, { example?: unknown }> };
};

function annotate(document: OpenAPIObject, access: Map<string, string>) {
  const operations = Object.values(document.paths).flatMap(
    (path) => Object.values(path) as Operation[],
  );
  for (const operation of operations) {
    const id = operation.operationId ?? '';
    operation.description = `Acesso: ${access.get(id)}`;
    const json = operation.requestBody?.content?.['application/json'];
    if (json) json.example = examples[id];
  }
  return document;
}

export function setupSwagger(app: NestExpressApplication) {
  const config = new DocumentBuilder()
    .setTitle('Nippon Drive API')
    .setDescription(introduction)
    .setVersion('1')
    .build();
  const document = () =>
    annotate(
      SwaggerModule.createDocument(app, config, { operationIdFactory: operationId }),
      accessByOperation(app),
    );
  SwaggerModule.setup('docs', app, document, { useGlobalPrefix: true, raw: ['json'] });
}

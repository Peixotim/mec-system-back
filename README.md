# mec-system-back

API da oficina Nippon Drive: equipe e papéis, clientes, veículos, ordens de serviço, orçamento, fotos, painel e área do cliente.

NestJS 12, TypeORM, PostgreSQL, armazenamento compatível com S3.

## Rodar

Precisa de Node 24, pnpm e Docker.

```sh
pnpm install
cp .env.example .env            # preencha OWNER_NAME, OWNER_USERNAME e OWNER_PASSWORD
docker compose up -d --wait     # PostgreSQL em 5433, Garage em 3900
pnpm start:dev                  # http://localhost:3333/api
```

Se ainda não houver ninguém cadastrado, a API cria o dono com essas variáveis ao subir.

## Testar as rotas

Abra `http://localhost:3333/api/docs`. Entre por `POST /api/auth/staff/login`: os cookies ficam no navegador e as demais rotas passam a responder conforme o papel. O documento OpenAPI está em `/api/docs-json`.

Fora da página, todo pedido que não seja `GET` precisa do cabeçalho `Origin` com um endereço de `APP_ORIGINS`.

## Variáveis

| Variável | Para quê |
|---|---|
| `NODE_ENV` | `development`, `test` ou `production` |
| `PORT` | Porta da API (3333) |
| `TRUST_PROXY` | Proxies na frente da API, para ler o endereço do visitante |
| `PROXY_SECRET` | Opcional; permite ao site informar o endereço do visitante |
| `DATABASE_URL` | Conexão com o PostgreSQL |
| `JWT_SECRET` | Assina o token de acesso (32 caracteres ou mais) |
| `ACCESS_CODE_KEY` | 32 bytes em base64; cifra o código de acesso dos clientes |
| `APP_ORIGINS` | Endereços que podem alterar dados |
| `SWAGGER_ENABLED` | Documentação; ligada fora de produção |
| `OWNER_NAME`, `OWNER_USERNAME`, `OWNER_PASSWORD` | Primeiro dono, criado ao subir se não houver ninguém cadastrado |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | Armazenamento das fotos |

Os valores de `.env.example` são só para desenvolvimento. Em produção a API recusa subir com os segredos de exemplo.

## Rotas

Todas começam com `/api`. Erros respondem `{ "error": "mensagem" }`.

| Rota | Quem |
|---|---|
| `GET health` | público |
| `POST auth/staff/login`, `POST auth/customer/login`, `POST auth/refresh`, `POST auth/logout` | público |
| `GET auth/me` | quem tem sessão |
| `GET staff`, `POST staff`, `PATCH staff/:id`, `DELETE staff/:id` | `team.manage` |
| `GET customers`, `GET customers/:id` | equipe |
| `POST customers`, `PATCH customers/:id` | `customers.write` |
| `GET vehicles`, `GET vehicles/:id` | equipe |
| `POST vehicles`, `PATCH vehicles/:id` | `customers.write` |
| `GET orders`, `GET orders/:id`, `GET orders/:id/photos/:photoId` | equipe |
| `POST orders` | `order.open` |
| `PATCH orders/:id/status` | `status.change` |
| `POST orders/:id/entries`, `DELETE orders/:id/entries/:entryId` | `service.write` |
| `POST orders/:id/entries/:entryId/photos`, `DELETE .../photos/:photoId` | `service.write` |
| `POST orders/:id/items`, `DELETE orders/:id/items/:itemId` | `quote.write` |
| `GET orders/:id/inspection` (e fotos e assinaturas) | equipe |
| `PUT orders/:id/inspection`, avarias, fotos, assinaturas e entrega | `inspection.write` |
| `GET me/orders/:id/inspection`, `POST .../confirm` | cliente, só o que é dele |
| `GET track/:token/inspection`, `POST .../confirm` | quem tem o link |
| `GET dashboard` | equipe; faturamento com `revenue.view`, custo com `cost.view` |
| `GET me/orders`, `GET me/orders/:id`, `GET me/orders/:id/photos/:photoId` | cliente, só o que é dele |
| `POST me/orders/:id/quote/approve` | cliente, só o que é dele |
| `GET track/:token`, `GET track/:token/photos/:photoId` | quem tem o link |
| `POST track/:token/quote/approve` | quem tem o link |

## Papéis

| Permissão | Dono | Mecânico | Atendente | Financeiro |
|---|:-:|:-:|:-:|:-:|
| `service.write` | sim | sim | | |
| `status.change` | sim | sim | sim | |
| `order.open` | sim | sim | sim | |
| `inspection.write` | sim | sim | sim | |
| `customers.write` | sim | | sim | |
| `quote.write` | sim | | sim | sim |
| `cost.view` | sim | | | sim |
| `revenue.view` | sim | | | sim |
| `team.manage` | sim | | | |

## Segurança

- Senhas com argon2id. Códigos de acesso dos clientes cifrados com AES-256-GCM, porque a oficina precisa mostrá-los.
- Sessões no banco: token de acesso de 15 minutos e renovação rotativa, em cookies `HttpOnly`, `Secure` e `SameSite=Lax`.
- Toda rota é fechada até declarar quem pode usar. O papel é lido do banco a cada pedido.
- Custo interno nunca é enviado a quem não pode vê-lo, nem à área do cliente.
- Limite de tentativas erradas de login por conta e por endereço.
- Fotos conferidas pelos bytes, até 5 MB, em armazenamento privado.

## Comandos

| Comando | O que faz |
|---|---|
| `pnpm lint`, `pnpm typecheck` | Estilo e tipos |
| `pnpm test` | Testes unitários |
| `pnpm test:integration` | Testes contra PostgreSQL e Garage do Docker |
| `pnpm migration:generate src/database/migrations/Nome` | Gera uma migration a partir das entidades |
| `pnpm migration:check` | Falha se as entidades e as migrations divergirem |
| `pnpm owner:create` | Cria o primeiro dono |

## Publicação

Passo a passo em [docs/deploy.md](docs/deploy.md).

# Lixeira de ordens de serviço Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O dono manda ordens de serviço para uma lixeira, restaura ou apaga de vez; a ordem removida some de toda leitura e do faturamento.

**Architecture:** `@DeleteDateColumn` (`deletedAt`) em `ServiceOrder`: o TypeORM filtra a lixeira em `find`, query builder e relações. Leituras diretas por `orderId` (fotos e vistoria do staff) ganham um guarda explícito. Três rotas novas só do dono, mais a lista da lixeira. O site ganha botão, link e tela.

**Tech Stack:** NestJS 12, TypeORM, PostgreSQL, Vitest (API: `pnpm test` unitário e `pnpm test:integration` e2e com Postgres via Docker); Next.js 16, React, Vitest + Testing Library, Playwright (site).

**Spec:** `docs/superpowers/specs/2026-12-06-order-trash-design.md` (repositório da API).

## Global Constraints

- Permissão `order.delete`, só do papel `owner`, idêntica nos dois repositórios.
- Commits: **um arquivo por commit**, em inglês, Conventional Commits, sem menção a IA, sem `Co-Authored-By` nem `Claude-Session`, sem "Generated with" (vale também para o PR). Nunca `--no-verify`.
- API: aspas simples, ponto e vírgula, sem `any`, sem `@ts-ignore`, sem `eslint-disable`, sem `.skip`/`.only`. Antes de cada commit: `pnpm lint && pnpm typecheck && pnpm test`.
- Site: `src/features` com aspas simples e sem ponto e vírgula; `src/app` com aspas duplas e ponto e vírgula; sem `any`; mobile primeiro (390px), claro e escuro, tokens semânticos, sem emoji, sem roxo, sem `#FFFFFF`/`#000000` puros; fronteiras entre features pelo lint. Antes de cada commit: `pnpm lint && pnpm typecheck && pnpm test`.
- Textos de tela em PT-BR. Custo nunca aparece na lixeira (só preço).
- Branch da API: `feat/order-trash` a partir de `main`. Site: `feat/order-trash` a partir de `main` do site (não da `feat/qr-export`).
- Sem push, PR ou merge sem o usuário pedir.
- Publicar a API antes do site.

## Review Focus

1. Ordem na lixeira ainda alcançável por leitura direta de `orderId`: fotos do staff (`GET /orders/:id/photos/:photoId`) e vistoria (`GET /orders/:id/inspection`, fotos e assinaturas). Esperado: 404 em todas. (Task 3)
2. Ordem na lixeira aceitar edição: serviço, item de orçamento, etapa, vistoria. Esperado: 404 e nada muda. (Task 3)
3. Apagar de vez uma ordem que não está na lixeira. Esperado: 404 e nada some. (Task 6)
4. Apagar de vez deixar arquivo órfão ou apagar arquivo de outra ordem. Esperado: só os arquivos daquela ordem somem do armazenamento. (Task 6)
5. Cliente com todas as ordens na lixeira quebrar a área do cliente ou o status do veículo. Esperado: veículo com `orders: []` e status `noOrders`. (Task 3)

---

### Task 1: Permissão `order.delete` na API

**Files:**
- Modify: `src/common/domain/permissions.ts` (acrescenta `'order.delete': ['owner']` em `grants`)
- Test: `src/common/domain/permissions.spec.ts` (acrescenta a linha à `matrix`)

**Interfaces:**
- Produces: `Permission` passa a incluir `'order.delete'`; `can('owner', 'order.delete') === true` e falso para os outros papéis.

- [ ] **Step 1: Teste.** Em `permissions.spec.ts`, acrescentar `'order.delete': ['owner']` à `matrix` (o `it.each` existente já afirma os papéis).
- [ ] **Step 2: Rodar `pnpm test src/common/domain/permissions.spec.ts`.** Esperado: FALHA de tipo/valor, `order.delete` ainda não existe.
- [ ] **Step 3: Implementar** a linha em `grants`.
- [ ] **Step 4: Rodar o mesmo teste.** Esperado: PASSA, e o teste `lists the permissions of a role` (mecânico) segue passando.
- [ ] **Step 5: Commit** um arquivo por vez: `test: pin who may remove orders` (spec), `feat: add the order.delete permission` (permissions.ts).

### Task 2: Coluna `deletedAt`

**Files:**
- Modify: `src/modules/orders/serviceOrder.entity.ts` (acrescenta `@DeleteDateColumn({ type: 'timestamptz' }) deletedAt: Date | null;`)
- Create: `src/database/migrations/1796525000000-OrderTrash.ts` (classe `OrderTrash1796525000000`: `up` = `ALTER TABLE "service_orders" ADD "deletedAt" TIMESTAMP WITH TIME ZONE`; `down` = `ALTER TABLE "service_orders" DROP COLUMN "deletedAt"`)
- Modify: `src/database/dataSource.ts` (importar e registrar a migração na lista `migrations`)
- Test: `test/schema.e2e-spec.ts` (já existe: `leaves nothing for TypeORM to change after the migrations`)

**Interfaces:**
- Produces: `ServiceOrder.deletedAt: Date | null`; o TypeORM passa a ocultar linhas com `deletedAt` preenchido.

- [ ] **Step 1: Subir o banco de teste** (`docker compose up -d --wait`, Docker Desktop ligado) e rodar `pnpm test:integration test/schema.e2e-spec.ts`. Esperado: PASSA (linha de base).
- [ ] **Step 2: Acrescentar só a coluna na entidade** e rodar o mesmo teste. Esperado: FALHA, o TypeORM ainda quer criar `deletedAt`.
- [ ] **Step 3: Criar a migração e registrá-la** em `dataSource.ts`.
- [ ] **Step 4: Rodar o teste de esquema.** Esperado: PASSA. Rodar também `pnpm migration:check`. Esperado: sem diferenças pendentes.
- [ ] **Step 5: Commits** um por arquivo: entidade, migração, dataSource (as mensagens `feat: add deletedAt to service orders`, `feat: migrate the order trash column`, `chore: register the order trash migration`). Os dois primeiros deixam o esquema temporariamente inconsistente entre si; aceito, por causa da regra de um arquivo por commit.

### Task 3: Mandar para a lixeira e esconder em toda leitura

**Files:**
- Create: `test/orderTrash.e2e-spec.ts` (esta task cria o arquivo; as seguintes acrescentam testes)
- Modify: `src/modules/orders/orders.service.ts`, `src/modules/orders/orders.controller.ts`, `src/modules/inspections/inspections.service.ts`, `src/modules/photos/photos.service.ts`, `test/support/routes.ts`
- Possível: `src/modules/dashboard/dashboard.service.ts`, `src/modules/customers/customers.service.ts`, `src/modules/vehicles/vehicles.service.ts`, `src/modules/client/client.service.ts`, `src/modules/orders/inspectionProgress.ts`, só onde o teste provar vazamento (ver Step 5).

**Interfaces:**
- Produces:
  - `OrdersService.trash(id: string): Promise<void>`, usa `locked` e `manager.softDelete(ServiceOrder, id)`; ordem inexistente ou já removida dá 404 (`orderNotFound`).
  - `OrdersService.assertExists(id: string): Promise<void>`, lança `orderNotFound()` se não houver ordem visível (a removida conta como inexistente).
  - Rota `DELETE /api/orders/:id` com `@RequirePermission('order.delete')`, `@HttpCode(204)`, `@ApiOperation({ summary: 'Mandar a ordem para a lixeira' })`.
  - Em `test/support/routes.ts`: linha `'DELETE /api/orders/:id order.delete'`.

- [ ] **Step 1: Escrever os testes em `test/orderTrash.e2e-spec.ts`** (mesmo esqueleto de `orders.e2e-spec.ts`: `createTestApp`, `resetDatabase`, `signInStaff`, `createCustomer/createVehicle/createOrder`). Uma ordem montada por um helper `workshop()` com um item de orçamento (preço 9000, custo 5111, quantidade 2). Nomes e asserções:
  - `sends an order to the trash and hides it from every list`: dono faz `DELETE /api/orders/:id` → 204; depois `GET /api/orders` é `[]`; `GET /api/orders?search=abc1d23` é `[]`; `GET /api/vehicles/:vehicleId` tem `orders: []`; `GET /api/customers/:customerId` tem `vehicles[0].orders` vazio. A linha continua no banco: `orders().findOne({ where: { id }, withDeleted: true })` tem `deletedAt` preenchido.
  - `answers 404 to every way of reading or changing a trashed order`: com a ordem na lixeira, o dono recebe 404 em `GET /api/orders/:id`, `PATCH /api/orders/:id/status` (`{ from: 'open', to: 'inProgress' }`), `POST /api/orders/:id/entries`, `POST /api/orders/:id/items`, `PUT /api/orders/:id/inspection` e `GET /api/orders/:id/inspection`. Repetir o `DELETE` também dá 404. O status no banco continua `open`.
  - `does not serve the files of a trashed order`: semear uma foto de serviço (`Photo` com `fileKey` guardada em `test.storage.put`) e uma foto e assinaturas de vistoria; depois de trash, `GET /api/orders/:id/photos/:photoId`, `GET /api/orders/:id/inspection/photos/:photoId`, `GET /api/orders/:id/inspection/signature` e `GET /api/orders/:id/inspection/delivery/signature` dão 404 (antes de trash dão 200).
  - `closes the tracking page and the customer area`: `GET /api/track/:token` 404 e o cliente logado (`signInCustomer`) vê o veículo com `orders: []` e `status: 'noOrders'` em `GET /api/me/orders`; `GET /api/me/orders/:id` 404.
  - `takes a finished order out of the revenue`: ordem `finished` com `finishedAt: new Date()` e item de preço 1000; `GET /api/dashboard` (dono) tem `month.revenueCents` 1000; depois de trash, `month.revenueCents` 0 e `recentTotalsCents` sem esse valor.
  - `refuses everyone but the owner`: mecânico, atendente e financeiro recebem 403 no `DELETE`; a ordem continua listada.
- [ ] **Step 2: Rodar `pnpm test:integration test/orderTrash.e2e-spec.ts`.** Esperado: FALHA (rota inexistente, 404/405 nos `DELETE`).
- [ ] **Step 3: Implementar** `trash`, `assertExists` e a rota; acrescentar `'DELETE /api/orders/:id order.delete'` ao `routes.ts`. Chamar `await this.orders.assertExists(orderId)` no começo de `InspectionsService.find`, `photo` e `signature`, e de `PhotosService.ofOrder` (leituras diretas por `orderId`; `InspectionsService` já recebe `OrdersService`, `PhotosService` também).
- [ ] **Step 4: Rodar o arquivo de teste e depois `pnpm test:integration`.** Esperado: o arquivo novo passa; falhas em outros arquivos que dependiam de `GET /orders/:id/inspection` devolver vazio para ordem inexistente devem ser ajustadas ao 404 (anotar no commit quais).
- [ ] **Step 5: Para cada asserção de leitura que ainda vazar** (o painel, `CustomersService.detail`, `VehiclesService`, `ClientService`, `inspectionProgress`), corrigir no ponto exato: primeiro confirmar que o TypeORM já filtra; onde não filtrar, acrescentar `deletedAt IS NULL` explícito (`andWhere`) ou `withDeleted: false` onde houver SQL cru. Não mexer em ponto que o teste já mostra correto.
- [ ] **Step 6: Commits** um arquivo por vez, testes primeiro (`test: ...`), depois cada arquivo de código (`feat: ...` / `fix: ...`).

### Task 4: Lista da lixeira

**Files:**
- Modify: `src/modules/orders/orderSummaries.service.ts`, `src/modules/orders/orders.view.ts`, `src/modules/orders/orders.controller.ts`, `test/support/routes.ts`
- Test: `test/orderTrash.e2e-spec.ts`

**Interfaces:**
- Consumes: `OrderSummariesService`, `orderSummary(order, inspection?)`.
- Produces:
  - `OrderSummariesService.trashed(): Promise<TrashedOrder[]>`, ordem `deletedAt DESC`.
  - `trashedOrder(order: ServiceOrder, inspection?: InspectionProgress)` em `orders.view.ts` = `{ ...orderSummary(order, inspection), deletedAt: order.deletedAt }`; tipo `TrashedOrder`.
  - Rota `GET /api/orders/trash`, `@RequirePermission('order.delete')`, declarada **antes** de `@Get(':id')`. Routes: `'GET /api/orders/trash order.delete'`.

- [ ] **Step 1: Testes.** `lists the trashed orders, newest removal first, without any cost`: duas ordens removidas em instantes diferentes; `GET /api/orders/trash` (dono) devolve as duas na ordem certa, cada uma com `number`, `status`, `totalCents` (18000 para a do helper), `vehicle.plate`, `owner.name`, `deletedAt`; o JSON serializado não contém `unitCostCents` nem `costCents`; uma ordem não removida não aparece; mecânico recebe 403.
- [ ] **Step 2: Rodar o arquivo.** Esperado: FALHA (`/orders/trash` cai em `:id` e dá 400/404).
- [ ] **Step 3: Implementar** `trashed()` reaproveitando o query builder de `list` com `.withDeleted().andWhere('serviceOrder.deletedAt IS NOT NULL')` e `.orderBy('serviceOrder.deletedAt', 'DESC')`; a rota; a linha do `routes.ts`.
- [ ] **Step 4: Rodar o arquivo e `pnpm test:integration test/routes.e2e-spec.ts`.** Esperado: PASSA.
- [ ] **Step 5: Commits** por arquivo.

### Task 5: Restaurar

**Files:**
- Modify: `src/modules/orders/orders.service.ts`, `src/modules/orders/orders.controller.ts`, `test/support/routes.ts`
- Test: `test/orderTrash.e2e-spec.ts`

**Interfaces:**
- Produces:
  - `OrdersService.restore(id: string): Promise<void>`: trava a linha **incluindo removidas** (variante interna de `lock` com `withDeleted: true`, usada só aqui e em `purge`), exige que esteja removida (senão 404) e faz `manager.restore(ServiceOrder, id)`.
  - Rota `POST /api/orders/trash/:id/restore`, `@HttpCode(204)`, `@RequirePermission('order.delete')`. Routes: `'POST /api/orders/trash/:id/restore order.delete'`.

- [ ] **Step 1: Testes.** `restores an order exactly as it was`: ordem `finished` com serviço, item e inspeção; trash, depois restore (204); volta em `GET /api/orders`, `GET /api/orders/:id` devolve as mesmas entradas, itens e `status`; o dashboard volta a somar; `GET /api/track/:token` volta a dar 200. `refuses to restore an order that is not in the trash` → 404. `keeps the number of a restored order`. Mecânico recebe 403.
- [ ] **Step 2: Rodar.** Esperado: FALHA (rota inexistente).
- [ ] **Step 3: Implementar** a variante de trava, `restore` e a rota.
- [ ] **Step 4: Rodar o arquivo e `routes.e2e-spec.ts`.** Esperado: PASSA.
- [ ] **Step 5: Commits** por arquivo.

### Task 6: Apagar de vez

**Files:**
- Modify: `src/modules/orders/orders.service.ts` (ou arquivo vizinho `orderPurge.service.ts` se `OrdersService` passar a depender de `Storage` e criar ciclo; builder decide), `src/modules/orders/orders.controller.ts`, `test/support/routes.ts`
- Test: `test/orderTrash.e2e-spec.ts`

**Interfaces:**
- Consumes: `Storage.discard(keys: string[])` (já existe), a variante de trava com removidas (Task 5).
- Produces:
  - `purge(id: string): Promise<void>`: dentro da transação, trava com removidas; exige `deletedAt` preenchido (senão 404 e nada é apagado); junta as chaves de arquivo de fotos de serviço (`Photo.fileKey`), fotos de vistoria (`InspectionPhoto.fileKey`), `Inspection.signatureKey` e `Inspection.receiverSignatureKey` (ignorar nulas); `manager.delete(ServiceOrder, id)`; **depois** do commit, `storage.discard(chaves)`.
  - Rota `DELETE /api/orders/trash/:id`, `@HttpCode(204)`, `@RequirePermission('order.delete')`. Routes: `'DELETE /api/orders/trash/:id order.delete'`.

- [ ] **Step 1: Testes.** `erases a trashed order with everything under it`: ordem completa (serviço com foto, item, vistoria com avaria, foto e as duas assinaturas, tudo com arquivo em `test.storage`), outra ordem intacta com seus próprios arquivos; trash, depois purge (204); no banco (`withDeleted: true`) a ordem, `service_entries`, `photos`, `quote_items`, `inspections`, `inspection_damages`, `inspection_photos` daquela ordem somem; **todos** os arquivos dela viram `null` em `test.storage.get(key)` e os da outra ordem continuam. `refuses to erase an order that was never trashed` → 404, nada some, arquivos permanecem. `keeps the record when the storage fails`: `storage.remove` lançando erro não desfaz a remoção do banco (o `discard` só registra). Mecânico recebe 403.
- [ ] **Step 2: Rodar.** Esperado: FALHA.
- [ ] **Step 3: Implementar** `purge` e a rota.
- [ ] **Step 4: Rodar `pnpm test:integration`.** Esperado: tudo PASSA, incluindo `routes.e2e-spec.ts` e `swagger.e2e-spec.ts`.
- [ ] **Step 5: `pnpm lint && pnpm typecheck && pnpm test && pnpm migration:check`.** Esperado: verdes.
- [ ] **Step 6: Commits** por arquivo.

### Task 7: Permissão e tipos no site

(Repositório do site, branch `feat/order-trash` a partir de `main`.)

**Files:**
- Modify: `src/shared/auth/permissions.ts` (acrescenta `'order.delete': ['owner']`), `src/shared/data/model.ts` (tipo `TrashedOrder = OrderSummary & { deletedAt: string }`)
- Test: `src/shared/auth/permissions.test.ts` (acrescenta a linha à `matrix`)

**Interfaces:**
- Produces: `Permission` inclui `'order.delete'`; `TrashedOrder` exportado de `@/shared/data/model`.

- [ ] **Step 1: Teste** (linha na `matrix`). **Step 2:** rodar `pnpm test src/shared/auth/permissions.test.ts`, esperado FALHA. **Step 3:** implementar permissão e tipo. **Step 4:** teste PASSA.
- [ ] **Step 5: Commits** por arquivo (teste, permissions.ts, model.ts).

### Task 8: Botão "Remover ordem"

**Files:**
- Modify: `src/features/orders/actions.ts`, `src/features/orders/index.ts`, `src/app/(workshop)/orders/[id]/OrderScreen.tsx`
- Create: `src/features/orders/components/TrashOrderButton.tsx`, `src/features/orders/components/TrashOrderButton.test.tsx`

**Interfaces:**
- Produces:
  - `trashOrderAction(orderId: string): Promise<ActionState>` em `actions.ts`: `attempt(() => change(`/orders/${orderId}`, { method: 'DELETE' }))`.
  - `TrashOrderButton({ orderId }: { orderId: string })` exportado de `@/features/orders`: usa `ConfirmDialog` (`tone="danger"`, título "Remover ordem", mensagem "A ordem sai da lista e do faturamento. Dá para restaurar na lixeira.", `confirmLabel` "Remover"); ao sucesso faz `router.push('/orders')` (wrapper com `useRouter`, `ConfirmDialog` não navega sozinho).
- Consumes: `useCan('order.delete')` em `OrderScreen`: o botão só aparece para quem tem a permissão.

- [ ] **Step 1: Teste do componente.** Com `change` mockado: abrir o diálogo, confirmar chama `DELETE /orders/<id>` e depois `router.push('/orders')`; cancelar não chama nada; erro da API aparece no diálogo (`role="alert"`) e não navega.
- [ ] **Step 2: Rodar `pnpm test src/features/orders/components/TrashOrderButton.test.tsx`.** Esperado: FALHA.
- [ ] **Step 3: Implementar** ação, componente, export, e a linha no `OrderScreen` (visível só com `useCan('order.delete')`, fora da área impressa `print:hidden`).
- [ ] **Step 4: Teste PASSA.** Conferir no navegador (390px, claro e escuro) que, depois de confirmar, não surge tela de erro 404 nem erro no console enquanto o recarregamento de `/orders/:id` acontece; se surgir, navegar antes do recarregamento.
- [ ] **Step 5: Commits** por arquivo.

### Task 9: Tela da lixeira

**Files:**
- Create: `src/app/(workshop)/orders/trash/page.tsx`, `src/app/(workshop)/orders/trash/TrashScreen.tsx`, `src/features/orders/components/TrashedOrderRow.tsx`, `src/features/orders/components/TrashedOrderRow.test.tsx`
- Modify: `src/features/orders/actions.ts` (`restoreOrderAction`, `purgeOrderAction`), `src/features/orders/index.ts`, `src/app/(workshop)/orders/OrdersScreen.tsx` (link "Lixeira")

**Interfaces:**
- Produces:
  - `restoreOrderAction(orderId: string): Promise<ActionState>` → `POST /orders/trash/${orderId}/restore`.
  - `purgeOrderAction(orderId: string): Promise<ActionState>` → `DELETE /orders/trash/${orderId}`.
  - `TrashedOrderRow({ order }: { order: TrashedOrder })`: OS (`formatOrderNumber`), carro e placa, cliente, total (preço, `formatMoney` já existente no projeto), "removida em" (`formatDate`), botão "Restaurar" e botão "Apagar de vez" num `ConfirmDialog` (mensagem: "Apaga a ordem, as fotos e as assinaturas. Não tem volta.").
  - Rota `/orders/trash`: `TrashScreen` dentro de `Allowed permission="order.delete"`, `useResource<TrashedOrder[]>('/orders/trash')`, `PageHeader` título "Lixeira", `EmptyState` "Nenhuma ordem na lixeira." quando vazia, `metadata` título "Lixeira".
  - Link "Lixeira" no cabeçalho de `OrdersScreen` só com `useCan('order.delete')`.

- [ ] **Step 1: Teste da linha.** Mostra número, carro, cliente, total e data; "Restaurar" chama `restoreOrderAction`; "Apagar de vez" só chama `purgeOrderAction` depois de confirmar; nenhum texto de custo.
- [ ] **Step 2: Rodar.** Esperado: FALHA.
- [ ] **Step 3: Implementar** ações, linha, tela, página e o link. Conferir que `/orders/trash` vence o segmento dinâmico `[id]`.
- [ ] **Step 4: Rodar `pnpm test`.** Esperado: PASSA. Conferir a tela no navegador a 390px e em desktop, claro e escuro, com e sem ordens, e que quem não é dono é levado ao `/dashboard`.
- [ ] **Step 5: Commits** por arquivo.

### Task 10: Fluxo ponta a ponta no site

**Files:**
- Modify: `e2e/mainFlow.spec.ts` (novo `test` ao fim, no mesmo estilo: dono entra, abre ordem, remove, vê na lixeira, restaura)

- [ ] **Step 1: Escrever o teste** `the owner removes an order, finds it in the trash and restores it`: criar ordem pelo fluxo existente; em `/orders/<id>` apertar "Remover ordem" e confirmar; esperar `/orders` sem a ordem; abrir "Lixeira", ver a ordem; "Restaurar"; voltar a `/orders` e ver a ordem; um mecânico (acesso criado pelo teste existente) não vê "Remover ordem" nem o link "Lixeira". Terminar com "Apagar de vez" e conferir lixeira vazia.
- [ ] **Step 2: Rodar contra a API local nova** (subir a API da branch `feat/order-trash` em banco novo, como no QR: `pnpm test:e2e` conforme README). Esperado: PASSA.
- [ ] **Step 3: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.** Esperado: verdes.
- [ ] **Step 4: Commit.**

---

## Self-review

- **Spec:** remover em qualquer etapa (T3), página pública 404 (T3), lixeira com restaurar e apagar de vez (T4–T6, T9), faturamento (T3), permissão só do dono (T1, T7), link fora do menu (T9), tela e confirmação (T8–T9), publicar a API primeiro (Global Constraints), `migration:check` (T2, T6). Sem prazo automático nem lote: ficam de fora, como no desenho.
- **Tipos:** `TrashedOrder` (T4 na API, T7 no site), `trashOrderAction`/`restoreOrderAction`/`purgeOrderAction` e `TrashOrderButton`/`TrashedOrderRow` definidos antes do uso. `assertExists` e a trava com removidas definidos em T3/T5 e usados em T5/T6.
- **Achado fora do desenho:** leituras diretas por `orderId` do staff (fotos e vistoria) não passam pela ordem; T3 cobre com `assertExists` e testes.
- **Risco aceito:** commits de um arquivo deixam estados intermediários que não compilam; os testes valem no fim de cada task.

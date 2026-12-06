# Abrir ordem a partir de cliente e carro cadastrados — Plano de implementação

> **Para quem executa:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans. Passos com checkbox (`- [ ]`).

**Objetivo:** ao abrir uma ordem, o mecânico busca por placa, nome ou celular e escolhe cliente e carro já cadastrados; só cadastra do zero o que não existe.

**Arquitetura:** a API devolve os carros de cada cliente na busca de clientes e aceita `customerId` em `POST /orders` (carro novo para cliente existente, numa transação). O site troca o passo da placa por uma busca com cartões de cliente.

**Tech:** API NestJS 12 + TypeORM + Vitest (e2e com banco real). Site Next.js 16, React 19, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-06-order-from-registered-design.md` (repo da API).

**Repos e branches:** API `C:\Users\pedro\sistema-mecanico\mec-system-back`, site `C:\Users\pedro\sistema-mecanico\mec-system-front`; os dois no branch `feat/order-from-registered`, já criado a partir da `main`. Tasks 1–2 na API, 3–7 no site.

## Global Constraints

- Textos de interface em português do Brasil. Nomes de código em inglês, sem `_` e `-`.
- API: aspas simples, ponto e vírgula. Site: `src/features` e `src/shared` com aspas simples e sem ponto e vírgula; `src/app` com aspas duplas e ponto e vírgula. `app` importa `features` só pelo `index.ts`; feature não importa feature; `shared` não importa `features`.
- Sem `any`, `@ts-ignore`, `eslint-disable`, `.skip`, `.only`. Comentário só quando o porquê não é óbvio.
- Só tokens semânticos de cor, sem `#FFFFFF`/`#000000`, sem emoji, sem roxo. Alvos de toque de 44px ou mais, campos com 16px ou mais.
- Um commit por arquivo, Conventional Commits em inglês no imperativo. Mensagens e PRs nunca citam IA, assistente ou ferramenta de geração, e não levam trailers de coautoria. Nunca `--no-verify`.
- Antes de cada commit: API `pnpm lint && pnpm typecheck && pnpm test`; site `pnpm lint && pnpm typecheck && pnpm test`.
- Custo interno e dados de outros clientes nunca chegam ao navegador do cliente (esta mudança só toca telas da equipe).

## Review Focus

- Busca por celular com máscara, nome com acento e placa em minúsculas devolve o cliente certo (já é o comportamento de `GET /customers`; o teste de interface não deve quebrá-lo).
- Cliente com vários carros: a linha tocada abre a ordem do carro certo, e "Novo carro deste cliente" leva o `customer` certo.
- Duas aberturas ao mesmo tempo com a mesma placa nova para clientes diferentes: uma cria, a outra recebe 409 e nada fica gravado.
- `?customer=<id>` com id inexistente ou malformado mostra "não encontrado", não uma tela quebrada.
- `?plate=` inválida cai na busca com o texto preenchido, sem erro de tela.
- Dono, mecânico e atendente conseguem usar o fluxo; financeiro continua com 403 ao abrir ordem.

---

### Task 1: A busca de clientes mostra os carros de cada um

**Files:**
- Modify: `src/modules/customers/customers.view.ts`
- Test: `test/customers.e2e-spec.ts`

**Interfaces:**
- Consumes: `vehicleIdentity` de `src/modules/vehicles/vehicles.view.ts` (`{ id, plate, brand, model, year }`).
- Produces: cada item de `GET /api/customers` ganha `vehicles: { id, plate, brand, model, year }[]` (vazio sem carros), na mesma ordem de `plates`. `plates` continua.

- [ ] **Step 1: Teste que falha.** Em `customers.e2e-spec.ts`, `it('shows the cars of each customer with what tells them apart')`: criar João com um carro (`plate: 'ABC1D23'`, `brand: 'Honda'`, `model: 'Civic'`, `year: 2019`) e Bruna sem carro; entrar como `mechanic`; `GET /api/customers` deve ser `toMatchObject([{ name: 'Bruna', vehicles: [] }, { name: 'João Álvares', plates: ['ABC1D23'] }])` e `response.body[1].vehicles` deve ser `toEqual([{ id: civic.id, plate: 'ABC1D23', brand: 'Honda', model: 'Civic', year: 2019 }])`.
- [ ] **Step 2: Rodar e ver falhar.** `pnpm test:integration -- customers` → falha porque `vehicles` não existe.
- [ ] **Step 3: Implementar** em `customerSummary`: `vehicles: customer.vehicles.map(vehicleIdentity)`, mantendo `plates`.
- [ ] **Step 4: Rodar.** Mesmo comando → passa; depois `pnpm lint && pnpm typecheck && pnpm test`.
- [ ] **Step 5: Commit** `test/customers.e2e-spec.ts` e `src/modules/customers/customers.view.ts`, um commit cada (`test: cover the cars in the customer search`, `feat: list the cars of each customer in the search`).

### Task 2: Abrir ordem com carro novo para cliente já cadastrado

**Files:**
- Modify: `src/modules/orders/orders.schemas.ts`, `src/modules/orders/orders.service.ts`
- Test: `test/orders.e2e-spec.ts`

**Interfaces:**
- Consumes: `VehiclesService.insert(manager, { ...vehicle, customerId })` (já responde 404 "Cliente não encontrado." e 409 "A placa X já está cadastrada.").
- Produces: `existingCustomerSchema = z.object({ customerId: z.guid('Cliente não encontrado.') })`; `POST /api/orders` aceita `{ customerId, plate, brand, model, year, complaint, mileageKm }` e responde 201 com o id da ordem. Ordem de decisão do corpo: `vehicleId`, depois `customerId`, depois cliente completo.

- [ ] **Step 1: Testes que falham** em `orders.e2e-spec.ts` (usar o `intake` do arquivo sem `name`, `phone`, `accessCode`):
  - `opens an order with a new car for a registered customer`: cliente criado por `createCustomer`; como `attendant`, `POST` com `{ customerId, plate: 'DEF5G67', brand: 'Fiat', model: 'Argo', year: '2021', complaint, mileageKm }` → 201; a ordem guardada tem `vehicle.customerId === customer.id`, `vehicle.plate === 'DEF5G67'`; `Customer.count()` continua 1.
  - `refuses an unknown or malformed customer`: id inexistente → 404 `{ error: 'Cliente não encontrado.' }`; `'abc'`, `5`, `null` → 400; nenhum veículo nem ordem criados.
  - `leaves nothing behind when the plate of a registered customer is taken`: placa de outro carro → 409 `{ error: 'A placa ABC1D23 já está cadastrada.' }`; `Vehicle.count()` e `orders().count()` iguais aos de antes.
  - `refuses a car with missing data for a registered customer`: `brand: ''` → 400 `{ error: 'Informe a marca.' }`, nada criado.
  - `prefers the vehicle when the body names both`: com `vehicleId` e `customerId` juntos e sem campos de carro → 201 usando o veículo; `Vehicle.count()` não muda.
  - `opens two orders for the same new plate at once and keeps one`: dois `POST` simultâneos (`Promise.all`) com a mesma placa nova para dois clientes diferentes → um 201 e um 409; `Vehicle.count()` aumenta em 1.
- [ ] **Step 2: Rodar e ver falhar.** `pnpm test:integration -- orders` → os novos falham (hoje o corpo cai no formulário completo e responde 400).
- [ ] **Step 3: Schema** `existingCustomerSchema` em `orders.schemas.ts`, ao lado de `existingVehicleSchema`.
- [ ] **Step 4: Serviço.** Em `OrdersService.open`, depois do ramo de `vehicleId` e antes do formulário completo, tratar o corpo que nomeia `customerId` (helper `namesCustomer`, irmão de `namesVehicle`): ler `customerId`, validar o carro com `vehicleSchema`, e numa transação inserir o carro com `this.vehicles.insert(manager, { ...vehicle, customerId })` e a ordem com `this.insert(manager, id, order)`.
- [ ] **Step 5: Rodar.** Mesmo comando → passa; depois `pnpm lint && pnpm typecheck && pnpm test` e `pnpm test:integration` inteiro.
- [ ] **Step 6: Commits**, um por arquivo, testes antes do código: `test/orders.e2e-spec.ts`, `src/modules/orders/orders.schemas.ts`, `src/modules/orders/orders.service.ts`.

### Task 3: Tipo do resumo de cliente e destino da abertura de ordem

**Files:**
- Modify: `src/shared/data/model.ts`, `src/features/orders/actions.ts`
- Test: `src/features/orders/actions.test.ts` (novo, roda em Node)

**Interfaces:**
- Produces: `CustomerSummary = Customer & { plates: string[]; vehicles: Vehicle[] }`; `export type OpenTarget = { vehicleId: string } | { customerId: string } | null` e `openOrderAction(target: OpenTarget, _state: ActionState, form: FormData): Promise<ActionState>`, que envia `POST /orders` com `{ ...fieldsOf(form), ...target }` e redireciona para `/orders/<id>/inspection`.

- [ ] **Step 1: Teste que falha** em `actions.test.ts`, com `vi.mock('@/shared/api/resource', () => ({ change: vi.fn() }))` e `change` resolvendo `{ id: 'order-1' }`. Três testes: com `{ customerId: 'customer-1' }` e um `FormData` com `plate` e `complaint`, `change` recebe `('/orders', { method: 'POST', body: { plate, complaint, customerId: 'customer-1' } })`; com `{ vehicleId: 'vehicle-1' }` o corpo leva `vehicleId`; com `null` o corpo é só o formulário. O estado devolvido é `{ error: null, redirectTo: '/orders/order-1/inspection' }`.
- [ ] **Step 2: Rodar e ver falhar.** `pnpm exec vitest run src/features/orders/actions.test.ts` → falha (assinatura antiga recebe `string | null`).
- [ ] **Step 3: Implementar** o tipo `OpenTarget`, a nova assinatura de `openOrderAction` e o campo `vehicles` em `CustomerSummary`.
- [ ] **Step 4: Rodar** o teste, depois `pnpm lint && pnpm typecheck && pnpm test`. O typecheck vai acusar `IntakeForm` (chama `bind(null, vehicleId ?? null)`); ajuste mínimo lá fica para a Task 5, então deixe `IntakeForm` compilando com `vehicleId ? { vehicleId } : null` neste commit se o typecheck exigir (ledger: ruling).
- [ ] **Step 5: Commits**, um por arquivo: `actions.test.ts`, `model.ts`, `actions.ts` (e `IntakeForm.tsx` se tocado).

### Task 4: Cartões de cliente com carros (`CustomerPicker`)

**Files:**
- Create: `src/features/orders/components/CustomerPicker.tsx`
- Modify: `src/features/orders/index.ts`
- Test: `src/features/orders/components/CustomerPicker.test.tsx`

**Interfaces:**
- Produces: `CustomerPicker({ customers, newHref }: { customers: CustomerSummary[]; newHref: string })`, exportado pelo `index.ts` da feature. Não é componente de cliente (só links).

Comportamento: um cartão por cliente com `Avatar`, nome, celular (`formatPhone`) e, para cada carro, uma linha-link com `PlateTag`, "marca modelo ano" para `/orders/new?plate=<plate>`; cada cartão termina com o link "Novo carro deste cliente" para `/orders/new?customer=<id>`. Sem clientes: `EmptyState` "Nenhum cliente encontrado" e o link "Cadastrar cliente e carro novos" para `newHref`. Com clientes, o mesmo link aparece no fim da lista. Alvos de toque de 44px ou mais.

- [ ] **Step 1: Teste que falha** (`.test.tsx`, jsdom): com dois clientes (um com dois carros, outro sem), existem 2 links de carro com `href` `/orders/new?plate=ABC1D23` e `/orders/new?plate=XYZ9A88`; "Novo carro deste cliente" aparece 2 vezes, com `href` `/orders/new?customer=<id>` de cada um; com lista vazia aparece "Nenhum cliente encontrado" e o link "Cadastrar cliente e carro novos" com o `href` recebido; o celular aparece formatado `(31) 91111-2222`.
- [ ] **Step 2: Rodar e ver falhar** (arquivo do componente inexistente).
- [ ] **Step 3: Implementar** o componente seguindo `CustomerList.tsx` para espaçamento, cores e animação; exportar no `index.ts`.
- [ ] **Step 4: Rodar** o teste; `pnpm lint && pnpm typecheck && pnpm test`.
- [ ] **Step 5: Commits**, um por arquivo: teste, componente, `index.ts`.

### Task 5: `IntakeForm` para cliente já cadastrado

**Files:**
- Modify: `src/features/orders/components/IntakeForm.tsx`
- Test: `src/features/orders/components/IntakeForm.test.tsx` (novo, jsdom)

**Interfaces:**
- Consumes: `openOrderAction`, `OpenTarget` (Task 3).
- Produces: `IntakeForm({ vehicleId, customer, plate }: { vehicleId?: string; customer?: { id: string }; plate?: string })`. Com `vehicleId`: só "Atendimento". Com `customer`: "Veículo" e "Atendimento", sem os campos do cliente, e a ação é ligada a `{ customerId: customer.id }`. Sem nenhum: os três passos de hoje, com `plate` opcional (vazio quando não vem).

- [ ] **Step 1: Testes que falham** com `vi.mock('../actions', ...)`: com `customer` não existe o campo "Nome do cliente" e existem "Placa", "Marca", "Modelo", "Ano", "O que o cliente relatou", "Quilometragem"; com `vehicleId` só existem os campos de atendimento; sem nenhum, existem "Nome do cliente" e "Celular com DDD", e "Placa" vem vazio quando `plate` não é passado.
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar** a prop e a numeração dos passos (`steps` por caso); `VehicleFields` recebe `plate` opcional como já recebe.
- [ ] **Step 4: Rodar**; `pnpm lint && pnpm typecheck && pnpm test`.
- [ ] **Step 5: Commits**: teste, depois `IntakeForm.tsx`.

### Task 6: Tela de nova ordem com a busca

**Files:**
- Modify: `src/app/(workshop)/orders/new/NewOrderScreen.tsx`, `src/app/(workshop)/orders/new/page.tsx`
- Delete: `src/shared/ui/PlateLookup.tsx` (fica sem uso)

**Interfaces:**
- Consumes: `CustomerPicker`, `IntakeForm` (Tasks 4–5), `SearchForm` (`shared/ui`), `normalizePlate`, `useResource`, `pending`.
- Produces: `NewOrderScreen({ plate, search, customerId, fresh }: { plate: string; search: string; customerId: string; fresh: boolean })`; `page.tsx` lê `plate`, `search`, `customer` e `new` de `searchParams` (texto, ou `""`/`false`).

Estados, nesta ordem de decisão (a placa só conta se `normalizePlate` a aceita; placa inválida vira o texto da busca):
1. `customerId`: busca `/customers/<id>`; cartão do cliente (Avatar, nome, celular), `IntakeForm key={customerId} customer={{ id }}`; kicker "Passo 2 de 2", descrição "Cliente já cadastrado. Falta o carro e o atendimento.", voltar para `/orders/new` com o rótulo "Trocar cliente".
2. Placa válida: o passo 2 de hoje (carro encontrado: cartão do carro + `IntakeForm vehicleId`; não encontrado: `IntakeForm plate`), voltar "Voltar à busca".
3. `fresh`: `IntakeForm` completo sem placa, kicker "Passo 2 de 2", descrição "Cliente e carro novos.", voltar "Voltar à busca".
4. Padrão: kicker "Passo 1 de 2", descrição "Busque o cliente ou o carro. Se não achar, cadastre.", `SearchForm action="/orders/new" label="Placa, nome ou celular"`, e `CustomerPicker` com os clientes de `/customers?search=<texto>`, `newHref` = `/orders/new?plate=<placa>` se o texto for uma placa válida, senão `/orders/new?new=1`.

Não há teste unitário da tela (ela só compõe componentes testados); a cobertura é o e2e da Task 7 e a conferência visual.

- [ ] **Step 1: Implementar** `NewOrderScreen.tsx` e `page.tsx` como acima (aspas duplas, ponto e vírgula, `"use client"` onde já existe); apagar `PlateLookup.tsx` e confirmar com `grep -rn PlateLookup src` que ninguém mais o usa.
- [ ] **Step 2: Rodar** `pnpm lint && pnpm typecheck && pnpm test && pnpm build`. Esperado: tudo limpo.
- [ ] **Step 3: Commits**, um por arquivo: `page.tsx`, `NewOrderScreen.tsx`, remoção de `PlateLookup.tsx`.

### Task 7: Ponta a ponta e conferência visual

**Files:**
- Modify: `e2e/mainFlow.spec.ts`

**Interfaces:**
- Consumes: API do branch `feat/order-from-registered` rodando em banco novo (como na lixeira: banco descartável, `OWNER_*` no start, `APP_ORIGINS=http://localhost:3117`, `pnpm e2e` com `E2E_OWNER_PASSWORD` e `API_URL`). Se a porta 3333 estiver ocupada por outro processo, usar outra porta e `API_URL`; não encerrar o processo alheio.

- [ ] **Step 1: Atualizar o teste principal.** O primeiro teste digita a placa em "Placa do veículo" e clica "Continuar". Trocar por: preencher "Placa, nome ou celular" com a placa em minúsculas, clicar "Buscar", clicar "Cadastrar cliente e carro novos" e seguir com os campos de cliente e carro como hoje.
- [ ] **Step 2: Teste novo** `the shop opens orders from registered customers and cars without typing them again`: como dono, em `/customers` criar um cliente sem carro (modal "Novo cliente", celular único por execução); em `/orders/new` buscar pelo celular e clicar "Novo carro deste cliente"; preencher placa nova (`TST${run[0]}G${run.slice(1, 3)}`), marca, modelo, ano, relato e quilometragem; abrir a ordem e chegar em `/orders/<id>/inspection`; em `/customers?search=<celular>` existir um único cliente mostrando a placa nova; em `/orders/new` buscar pela placa nova, clicar na linha do carro e abrir uma segunda ordem só com relato e quilometragem; buscar um texto sem resultado e ver "Cadastrar cliente e carro novos".
- [ ] **Step 3: Rodar** a API do branch e `pnpm e2e` → todos os testes passam (os 9 anteriores mais o novo).
- [ ] **Step 4: Conferência visual** a 390px (claro e escuro) e no desktop: passo de busca com resultados, sem resultados e cliente sem carro; passo do cliente escolhido; sem erro de console. Ver as imagens.
- [ ] **Step 5: Commit** `e2e/mainFlow.spec.ts`.

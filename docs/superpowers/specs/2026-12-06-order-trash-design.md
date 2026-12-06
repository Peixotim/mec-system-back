# Lixeira de ordens de serviço

Data: 2026-12-06. Tamanho: projeto médio. API e site mudam; uma migração.

## Intenção

O dono quer limpar e reorganizar as ordens: tirar da vista as de teste, as duplicadas e as abertas por engano, e também as reais que não devem mais aparecer. Como o faturamento é somado das ordens concluídas, tirar a ordem tira o valor dela do faturamento. Dinheiro não se perde por um clique errado, então a remoção é reversível: a ordem vai para uma lixeira, de onde o dono restaura ou apaga de vez.

## Objetivos

- Remover uma ordem de qualquer etapa (aberta, em andamento, aguardando, concluída). Ela some da lista, do painel, do faturamento, do histórico do veículo e da área do cliente.
- A página pública do QR de uma ordem removida mostra "não encontrada".
- Tela de lixeira com as ordens removidas, onde o dono restaura ou apaga de vez.
- Apagar de vez leva junto serviços, fotos, orçamento, vistoria, avarias, assinaturas e os arquivos no armazenamento.
- Restaurar devolve a ordem exatamente como estava, e o QR volta a funcionar.

## Fora do escopo

- Remover várias ordens de uma vez e esvaziar a lixeira inteira. Entra quando a remoção uma a uma ficar lenta de usar.
- Esvaziamento automático por prazo. Só some de vez quando o dono mandar.
- Registro de quem removeu e quando, além da data de remoção.
- Remover cliente, veículo ou membro da equipe (já existe para equipe; os outros ficam como estão).
- Reaproveitar o número da ordem. O número removido não volta.

## Anti-objetivos

- Uma ordem na lixeira aparecer em qualquer tela, busca ou soma. É a falha mais provável, e por isso cada leitura ganha um teste.
- Arquivo de foto ou assinatura ficar órfão depois de apagar de vez.
- Alguém sem ser o dono remover, restaurar ou apagar.

## Restrições

- Permissão nova `order.delete`, só do dono, igual nos dois lados (`common/domain/permissions.ts` na API e `shared/auth/permissions.ts` no site, que tem teste que trava a lista).
- Toda mudança numa ordem já passa por `OrdersService.locked`/`edit` (trava a linha). Remover, restaurar e apagar de vez usam a mesma trava.
- Arquivos só saem depois que a remoção no banco foi gravada (`Storage.discard`), como já é feito em serviços e fotos.
- Site: regras do `AGENTS.md` (mobile primeiro, claro e escuro, sem roxo, sem emoji, `ConfirmDialog` para confirmação). Commits um por arquivo, em inglês, sem menção a IA.
- Publicar a API primeiro: o site novo chama rotas que só existem depois dela. As migrações rodam ao subir a API (`docs/deploy.md`).

## Caminhos considerados

- **A. `@DeleteDateColumn` do TypeORM (escolhido).** Coluna `deletedAt` em `service_orders`. O TypeORM acrescenta `deletedAt IS NULL` aos `find`, ao query builder e às relações carregadas. Pouco código; risco é a regra ser silenciosa, tratado com um teste por leitura.
- **B. Coluna própria com filtro à mão em cada leitura.** Controle total, mas são oito pontos de leitura e esquecer um mostra ordem "apagada" ou soma no faturamento.
- **C. Tabela de arquivo separada.** Pesado: move a ordem e os filhos, e restaurar fica complexo. Não compensa.

## Desenho

### API (`mec-system-back`)

- Migração: `ALTER TABLE service_orders ADD "deletedAt" timestamptz` (nula). Entidade: `@DeleteDateColumn({ type: 'timestamptz' }) deletedAt: Date | null`.
- Pontos de leitura que precisam ignorar a lixeira (conferir cada um por teste): `OrderSummariesService.list`, `OrdersService.detail`, `lock` (o que dá 404 em edição e mudança de etapa de ordem removida), `DashboardService.relevantOrders`, `ClientService` (área do cliente e página pública por token), `CustomersService` e `VehiclesService` (ordens carregadas por relação e `vehicleStatus`), `inspectionProgress` e a leitura de vistorias. Onde houver SQL cru ou consulta que o TypeORM não filtra, acrescentar o filtro explícito.
- Rotas em `orders`, todas `@RequirePermission('order.delete')`:
  - `DELETE /orders/:id` envia para a lixeira (204). Usa `lock` e `manager.softDelete`. Repetir numa ordem já removida dá 404.
  - `GET /orders/trash` lista as removidas, mais recentes primeiro: número, veículo, cliente, etapa, total do orçamento (preço, sem custo), data de remoção. Declarada antes de `GET :id`.
  - `POST /orders/trash/:id/restore` restaura (204), com `lock` que enxerga removidas (`withDeleted`).
  - `DELETE /orders/trash/:id` apaga de vez (204), só se já estiver na lixeira, senão 404. Dentro da transação junta as chaves de arquivo (fotos dos serviços, fotos de avaria, `signatureKey`, `receiverSignatureKey`), faz `manager.delete(ServiceOrder, id)` (a cascata do banco leva serviços, fotos, orçamento, vistoria e avarias) e, depois de gravar, chama `storage.discard(chaves)`.
- `lock` ganha uma variante que enxerga removidas, usada só por restaurar e apagar de vez.

### Site (`mec-system-front`)

- Permissão `order.delete` espelhada, com o teste de `permissions.test.ts` atualizado.
- Tela da ordem: botão "Remover ordem" só para quem tem `order.delete`, num `ConfirmDialog`. A mensagem diz que a ordem sai do faturamento e que dá para restaurar na lixeira. Ao confirmar, volta para `/orders`.
- Lista de ordens: link "Lixeira" no cabeçalho, só para o dono. Não entra no menu principal.
- Nova rota `/orders/trash` ("Lixeira"), protegida por `Allowed permission="order.delete"`. Cada linha mostra OS, carro, cliente, total e "removida em". Botão "Restaurar" e botão "Apagar de vez" com `ConfirmDialog` que avisa que não tem volta e que leva as fotos. Estado vazio: "Nenhuma ordem na lixeira."
- Ações em `features/orders/actions.ts` no mesmo formato das atuais (`change` e `attempt`). A lista da lixeira e a de ordens recarregam depois de cada mudança.
- Tipos novos no modelo (`TrashedOrder`).

## Decisões minhas (para o dono corrigir)

- Só o dono pode remover, restaurar e apagar de vez.
- Qualquer etapa pode ir para a lixeira, inclusive concluída.
- Sem prazo automático; só remoção uma a uma; sem registro de quem removeu.
- A lixeira mostra o total em reais (preço), nunca custo ou margem.
- A lixeira fica atrás de um link na lista de ordens, não no menu, porque é de uso raro.

## Verificação

- API: testes e2e novos em `orders.e2e-spec.ts` (ou arquivo vizinho): remover, sumir de cada leitura listada acima, página pública 404, restaurar volta tudo, apagar de vez leva os filhos e chama o armazenamento, permissões de cada papel, concorrência com mudança de etapa.
- Painel: ordem concluída removida sai do faturamento do mês e volta ao restaurar.
- Site: testes de componente da lixeira e do botão, permissão no teste que trava a lista, e e2e do fluxo remover, abrir lixeira, restaurar.
- `pnpm lint && pnpm typecheck && pnpm test` nos dois repositórios, mais `migration:check` na API.

## O que fica para quem constrói

- Confirmar por teste que o TypeORM filtra a lixeira em relações aninhadas (`vehicles.orders`, joins do query builder); onde não filtrar, filtro explícito.
- Forma exata do tipo `TrashedOrder` e das mensagens de erro.
- Ordem dos commits (um arquivo por commit nos dois repositórios) e das branches: API em `feat/order-trash`; site em branch própria a partir de `main` (o PR do QR #4 mexe na mesma tela da ordem, então o conflito é pequeno e sai no merge).

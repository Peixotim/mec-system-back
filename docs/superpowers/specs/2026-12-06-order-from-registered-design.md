# Abrir ordem a partir de cliente e carro já cadastrados

Data: 2026-12-06. Tamanho: projeto pequeno a médio. API e site mudam; sem migração.

## Intenção

O mecânico cadastra o cliente (e às vezes o carro) antes de abrir a ordem. Hoje, ao abrir a ordem, a tela só pede a placa. Se a placa não está cadastrada, exige cliente e carro inteiros de novo, mesmo que o cliente já exista sem carro ou com outro carro. O trabalho é refeito e o cadastro pode divergir. A tela deve deixar escolher o que já existe e só pedir dados novos quando não houver.

## Objetivos

- Na abertura da ordem, uma busca única por placa, nome ou celular lista os clientes encontrados, cada um com seus carros.
- Tocar num carro abre o passo do atendimento para aquele carro, sem pedir dados de cliente nem de carro.
- Tocar em "Novo carro deste cliente" pede só os dados do carro e abre a ordem ligada àquele cliente, sem criar cliente.
- Cliente cadastrado sem carro aparece na busca e pode receber o primeiro carro na hora.
- Nada encontrado: "Cadastrar cliente e carro novos" leva ao formulário completo de hoje.
- A API aceita abrir a ordem com um carro novo para um cliente já cadastrado (`customerId`), em uma transação.

## Fora do escopo

- Trocar o dono de um carro ou unir clientes duplicados.
- Paginação da busca. A API já lista todos os clientes; a loja é pequena, e a busca estreita o resultado.
- Mudar as telas de cadastro de cliente e de veículo.
- Mudar o caminho "cliente novo com celular já cadastrado". Hoje a API reaproveita o cliente pelo celular e ignora o nome digitado. Com a busca, esse caminho fica raro e não é tocado aqui.
- Permissão nova. Abrir ordem continua com `order.open` (dono, mecânico, atendente).

## Anti-objetivos

- Abrir ordem para o cliente errado por tocar na linha errada. A tela do atendimento mostra o cliente e o carro escolhidos antes de enviar.
- Criar cliente duplicado ao anexar um carro novo a um cliente que já existe.
- Duas placas iguais. A API já recusa com 409; o fluxo novo mostra a mesma mensagem.
- Aparecer na busca algo que o papel da pessoa não pode ver. O resultado é o mesmo de `GET /customers`, que qualquer equipe já lê.

## Abordagens consideradas

- **A. Busca única (escolhida).** Um campo "placa, nome ou celular", resultado agrupado por cliente com seus carros. Escala para muitos registros, é um caminho só e reaproveita `GET /customers?search=`, que já casa nome, celular e placa.
- B. Duas listas completas, "Carro cadastrado" e "Cliente cadastrado". Mais toques e listas que crescem sem parar.

## Desenho

### API

- `customerSummary` passa a trazer também `vehicles`: lista de `{ id, plate, brand, model, year }`. `plates` continua, porque a tela de clientes usa. Os carros já vêm no join da busca; sem consulta extra.
- `POST /orders` aceita três formas de corpo, decididas nesta ordem:
  1. `vehicleId` + dados do atendimento: carro existente (como hoje).
  2. `customerId` + dados do carro + dados do atendimento: carro novo para cliente existente. Cliente inexistente responde 404 "Cliente não encontrado."; placa repetida responde 409 "A placa X já está cadastrada."
  3. Dados completos de cliente, carro e atendimento: como hoje.
- A forma 2 roda numa transação: carro e ordem juntos, ou nada.

### Site

- `/orders/new` ganha o passo de busca no lugar do campo de placa: campo "Placa, nome ou celular", envio por `?search=` (mesmo padrão da lista de ordens, link compartilhável).
- Resultado: um cartão por cliente com nome, celular e as linhas dos carros (placa, marca, modelo, ano). Cada carro leva a `/orders/new?plate=<placa>` (o passo 2 de hoje, que já reconhece a placa). Cada cartão tem "Novo carro deste cliente", que leva a `/orders/new?customer=<id>`.
- `/orders/new?customer=<id>`: mostra o cliente escolhido, pede os campos do carro e o atendimento, e envia `customerId`.
- Sem resultado: mensagem e botão "Cadastrar cliente e carro novos", que abre o formulário completo (se o texto digitado for uma placa válida, ela vem preenchida).
- `/orders/new?plate=<placa>` com placa não cadastrada continua abrindo o formulário completo.
- A tela de veículo e a de cliente mantêm seus links para abrir ordem.

## Decisões minhas (marcadas para você conferir)

- A busca reaproveita `GET /customers?search=`, sem endpoint novo de carros.
- Busca por envio de formulário, não a cada tecla: igual ao resto do site, sem estado novo no cliente.
- Sem limite de resultados. Se a loja crescer, o limite entra na API.
- O caminho "cliente novo com celular já cadastrado" fica como está (ver Fora do escopo).

## Verificação

- API: `customerId` com cliente existente cria só o carro e a ordem; cliente inexistente 404; placa repetida 409 e nada gravado (ordem e carro); corpo com `vehicleId` e `customerId` juntos usa `vehicleId`; `customerSummary` traz os carros do cliente e lista vazia para cliente sem carro.
- Site: cartão do cliente com e sem carro; busca vazia e sem resultado; ação de abrir ordem envia `customerId`.
- Ponta a ponta: cadastrar cliente sem carro, abrir ordem, buscar o cliente, "Novo carro deste cliente", ordem aberta ligada ao mesmo cliente (sem cliente novo); abrir ordem de carro já cadastrado pela busca.

## Foco da revisão

- Busca por celular com máscara, por nome com acento e por placa em minúsculas.
- Cliente com vários carros: a linha tocada abre a ordem do carro certo.
- Duas aberturas ao mesmo tempo com a mesma placa nova: uma ganha, a outra recebe 409.
- Papel atendente e mecânico conseguem usar o fluxo.

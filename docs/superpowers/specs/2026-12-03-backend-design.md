# Back-end da oficina (mec-system-back)

Data: 2026-12-03. Status: aprovado.

Legenda: **(decidido)** escolhido pelo dono do produto; **(proposta)** escolha da engenharia, válida até alguém contestar.

## 1. Intenção

Hoje tudo fica no navegador de cada visitante. O back-end passa a guardar os dados em um banco PostgreSQL (decidido), cobrindo tudo o que o front faz, inclusive os logins e o controle de papéis (decidido). Com isso o QR code e a área do cliente funcionam em qualquer aparelho, e login e permissão passam a ser conferidos no servidor.

## 2. Objetivos, não objetivos e anti-objetivos

Objetivos:
- API com paridade com o front atual.
- Senhas e códigos protegidos (decidido).
- Testes automatizados no back (decidido).
- Publicação no Coolify, em uma VPS da Hostinger (decidido).

Não objetivos **(proposta)**: várias oficinas, pagamento, estoque, nota fiscal, envio de WhatsApp, SMS ou e-mail, aprovação de orçamento pelo cliente, recuperação de senha por e-mail (o dono redefine), editar item de orçamento, paginação, importar dados de demonstração dos navegadores.

Anti-objetivos (falhamos mesmo que funcione):
- Custo ou margem em uma resposta para quem não pode ver.
- Alguém fazer, chamando a API direto, o que a tela não deixa.
- Perder os dados da oficina por falta de backup.

## 3. Abordagens

Fotos:

| Opção | Troca | Situação |
| --- | --- | --- |
| Cloudflare R2 | Fora da VPS, mas conta externa | Descartada |
| Armazenamento compatível com S3 dentro do Coolify | Tudo em um lugar, mais um serviço para manter e disco da VPS | **Escolhida (decidido)** |
| Pasta no disco da VPS | Mais simples, difícil de mover | Descartada |

Login:

| Opção | Troca | Situação |
| --- | --- | --- |
| Só sessão no banco | Simples, revogação imediata | Descartada |
| Só JWT | Sem consulta ao banco, revogação difícil | Descartada |
| JWT com sessões no banco | Token curto, renovação rotativa e revogação | **Escolhida (decidido)** |

## 4. Stack **(proposta, exceto o que está decidido)**

NestJS 12 em ESM (decidido NestJS), TypeORM 1.x (decidido), PostgreSQL em uma instância no Coolify (decidido), TypeScript strict, zod pela validação Standard Schema do Nest, `@nestjs/jwt`, `argon2`, cliente S3 da AWS, Vitest e Supertest, pnpm, ESLint, husky e commitlint, Docker.

Armazenamento: **Garage**, do catálogo do Coolify. Alternativa: SeaweedFS. O catálogo muda entre versões, então confirmar no painel antes da publicação. O código fala apenas o protocolo S3, para trocar de fornecedor só por configuração. O MinIO foi descontinuado e fica de fora.

## 5. Arquitetura

```
src/
  main.ts, app.module.ts
  config/       variáveis de ambiente validadas na partida
  database/     data source, migrations, comando do primeiro dono
  common/       middleware de sessão, guards, decorators, erros
  storage/      arquivos pelo protocolo S3
  modules/      auth, staff, customers, vehicles, orders, quotes, dashboard, client, health
```

Cada módulo tem controller (HTTP), service (regra) e entidades TypeORM. Validação na entrada; o service não conhece HTTP.

## 6. Dados

| Tabela | Campos principais | Regras |
| --- | --- | --- |
| `staff` | nome, usuário, papel, hash da senha | usuário único |
| `customers` | nome, celular, código cifrado | celular único |
| `vehicles` | cliente, placa, marca, modelo, ano | placa única |
| `service_orders` | número, veículo, token do QR, relato, km, situação, concluída em | número por sequência, token único e aleatório |
| `service_entries` | ordem, título, descrição | |
| `photos` | serviço, antes ou depois, chave do arquivo | |
| `quote_items` | ordem, descrição, tipo, quantidade, preço e custo em centavos | |
| `sessions` | dono da sessão (equipe ou cliente), hash do token de renovação atual e anterior, validade, revogada em | |
| `login_attempts` | identificador, tentativas, início da janela | |

Identificadores UUID. `synchronize` desligado; o esquema muda só por migration, aplicada quando o contêiner sobe.

## 7. Acesso

### Senhas e códigos

- Senha da equipe: hash argon2id. Não dá para ler de volta, só redefinir.
- Código de acesso do cliente: cifrado com AES-256-GCM e chave em variável de ambiente, porque a oficina mostra o código na ficha **(proposta)**. Quem tiver o banco sem a chave não lê.
- Token de renovação: guardado só como hash.

### Sessões

- Token de acesso JWT de 15 minutos, com o identificador da sessão. Token de renovação aleatório, trocado a cada uso; vale 7 dias para a equipe e 30 para o cliente **(proposta)**.
- Os dois vão em cookies `httpOnly`, `Secure`, `SameSite=Lax`. O front na Vercel repassa `/api` para o back, então o cookie é do próprio site e não há CORS **(proposta)**.
- Reuso de um token de renovação antigo revoga a sessão. O anterior é aceito por 30 segundos, para duas abas renovando juntas não derrubarem o usuário.
- Requisições que alteram dados exigem origem conhecida.
- Sair revoga a sessão. Remover um acesso ou trocar a senha revoga todas as sessões da pessoa.
- Tentativas: 5 falhas por usuário ou celular a cada 15 minutos, contadas no banco. Mensagem de erro genérica.

### RBAC

- Um **middleware** lê o token, confere a sessão no banco e anexa quem está logado. O papel vem do banco, então mudança de papel vale na hora.
- **Guards** decidem a permissão, porque no Nest o middleware não sabe qual rota vai executar.
- Toda rota exige login, a menos que seja marcada como pública. Rota nova sem permissão declarada falha no teste.
- Matriz aprovada, igual à do front:

| Permissão | Dono | Mecânico | Atendente | Financeiro |
| --- | --- | --- | --- | --- |
| `service.write` | sim | sim | | |
| `status.change` | sim | sim | sim | |
| `order.open` | sim | sim | sim | |
| `customers.write` | sim | | sim | |
| `quote.write` | sim | | sim | sim |
| `cost.view` | sim | | | sim |
| `revenue.view` | sim | | | sim |
| `team.manage` | sim | | | |

Qualquer pessoa da equipe lê ordens, clientes e veículos. O código do cliente só vai para quem tem `order.open`. Quem não tem `cost.view` não recebe custo, e o custo que enviar é ignorado.

### Primeiro dono

Não há cadastro aberto nem acesso de exemplo. Um comando cria o primeiro dono a partir de variáveis de ambiente, só quando não existe equipe.

## 8. Rotas da API (prefixo `/api`)

| Rota | Quem |
| --- | --- |
| `POST auth/staff/login`, `POST auth/customer/login`, `POST auth/refresh` | público |
| `GET auth/me` | logado |
| `POST auth/logout` | público, repetível |
| `GET, POST staff`; `PATCH, DELETE staff/:id` | `team.manage` |
| `GET customers`, `GET customers/:id` | equipe |
| `POST customers`, `PATCH customers/:id` | `customers.write` |
| `GET vehicles` (por placa ou cliente), `GET vehicles/:id` | equipe |
| `POST vehicles`, `PATCH vehicles/:id` | `customers.write` |
| `GET orders` (situação, busca, veículo), `GET orders/:id` | equipe |
| `POST orders` (veículo existente, ou cliente e veículo novos) | `order.open` |
| `PATCH orders/:id/status` | `status.change` |
| `POST orders/:id/entries`; `DELETE orders/:id/entries/:entryId` | `service.write` |
| `POST orders/:id/entries/:entryId/photos`; `DELETE .../photos/:photoId` | `service.write` |
| `POST orders/:id/items`; `DELETE orders/:id/items/:itemId` | `quote.write` |
| `GET dashboard` | equipe; faturamento só com `revenue.view` |
| `GET me/orders`, `GET me/orders/:id`, fotos | cliente, só o que é dele |
| `GET track/:token`, fotos | público, sem custo e sem telefone |
| `GET health` | público |

## 9. Regras

As mesmas do front: situações Aberta, Aguardando aprovação, Em execução e Concluída; concluída é somente leitura até reabrir; mudar a situação informa a anterior e responde conflito se outra tela já mudou; situação do veículo é calculada; não se exclui cliente, veículo nem ordem; não se remove o último dono nem o próprio acesso; abrir ordem com placa nova pode criar cliente e carro, inclusive pelo mecânico; mês do faturamento no fuso `America/Sao_Paulo`.

A visão do cliente é montada copiando campo por campo. Erros saem em português, com as mensagens que o front já usa.

## 10. Fotos

JPEG, PNG ou WebP conferidos pelos bytes, até 5 MB, nome aleatório. O armazenamento fica privado: a foto é entregue pela API depois de conferir o acesso. O arquivo é apagado depois que a remoção é gravada no banco.

## 11. Testes

- Unitários nas regras: permissões, totais, situação, visão do cliente, cifra, sessões.
- Integração contra um PostgreSQL de verdade, em Docker: cada rota com cada papel, vazamento de custo, rotação e revogação, limite de tentativas.
- Armazenamento substituído por um em memória nos testes.
- GitHub Actions roda lint, tipos e testes a cada envio.

## 12. Publicação no Coolify

- API em Docker, PostgreSQL em uma instância própria sem porta pública, Garage com volume persistente.
- Domínio ou subdomínio com HTTPS para a API.
- Backup agendado do PostgreSQL pelo Coolify. **Risco:** guardado na mesma VPS, ele some junto com ela. Recomendado um destino externo; as fotos também precisam de cópia.

## 13. Entregas

1. Repositório, base, banco, login, sessões e papéis.
2. Clientes, veículos, ordens, orçamento e painel.
3. Fotos.
4. Front ligado na API (documento próprio, no repositório do front).
5. Publicação no Coolify.

## 14. Convenções e o que fica a critério de quem implementa

Repositório novo `mec-system-back`, sem ligação com o `mecUp-back`. Código e commits em inglês, um commit por arquivo, Conventional Commits, sem menção a IA. Fica livre: divisão interna dos módulos, formato exato das respostas, nomes de colunas, forma do painel (consulta ou cálculo) e o armazenamento local de desenvolvimento.

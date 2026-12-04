# Publicação no Coolify

Os nomes de menus mudam entre versões do Coolify. O que depende disso está marcado com **confirme no painel**.

## 1. PostgreSQL

1. No projeto, crie um recurso **PostgreSQL** (versão 17).
2. Deixe **sem porta pública**.
3. Anote a URL interna de conexão. Ela vira `DATABASE_URL`.

A API roda as migrations ao subir, incluindo `CREATE EXTENSION unaccent`. O usuário padrão criado pelo Coolify tem essa permissão. Com um usuário restrito, crie a extensão antes, com um administrador.

## 2. Armazenamento das fotos (Garage)

1. Crie o serviço **Garage** do catálogo (**confirme no painel**).
2. Crie um bucket (por exemplo `workshop`) e uma chave com leitura e escrita só nesse bucket.
3. Anote endpoint interno (porta 3900), região, bucket, chave e segredo.
4. Confira que os dados do serviço estão em volume persistente.
5. Não publique o bucket: as fotos são entregues pela API, depois de conferir o acesso.

O código só usa o protocolo S3. Trocar de fornecedor é trocar as variáveis `S3_*`.

## 3. Aplicação

1. Crie uma **Application** a partir deste repositório, com build por **Dockerfile**.
2. Porta exposta: `3333`.
3. Ligue aplicação, banco e Garage na mesma rede (**confirme no painel**).
4. Rode **uma única instância**: as migrations sobem junto com a API.
5. Configure o domínio com HTTPS. Os cookies são `Secure` e não funcionam sem ele.

## 4. Variáveis

| Variável | Valor |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | `3333` |
| `DATABASE_URL` | URL interna do PostgreSQL |
| `JWT_SECRET` | `openssl rand -base64 48` |
| `ACCESS_CODE_KEY` | `openssl rand -base64 32` |
| `APP_ORIGINS` | Endereço do site, só esquema e domínio, sem barra no fim. Vários separados por vírgula |
| `TRUST_PROXY` | Quantidade de proxies na frente da API. O do Coolify: `1` |
| `PROXY_SECRET` | `openssl rand -base64 48`. O mesmo valor vai no site. Veja abaixo |
| `S3_ENDPOINT` | Endpoint interno do Garage |
| `S3_REGION` | Região do Garage |
| `S3_BUCKET` | Nome do bucket |
| `S3_ACCESS_KEY` | Chave de acesso |
| `S3_SECRET_KEY` | Segredo da chave |
| `SWAGGER_ENABLED` | Não defina. Em produção a documentação fica desligada |

Marque os segredos como secretos no painel.

> **Guarde `ACCESS_CODE_KEY` fora da VPS.** Os códigos de acesso dos clientes são cifrados com ela. Se ela se perder ou mudar, nenhum código gravado pode ser lido, e cada cliente precisa de um código novo.

Trocar `JWT_SECRET` apenas obriga a renovar as sessões.

### Endereço do visitante

A API limita tentativas de login erradas por conta (5 a cada 15 minutos) e por endereço (100 a cada 15 minutos).

`TRUST_PROXY` conta os proxies na frente da API:

- Número menor que o real: todos os visitantes parecem o mesmo endereço e dividem o limite.
- Número maior que o real: o visitante pode forjar o endereço e escapar do limite.

Com o site repassando `/api` (por exemplo na Vercel), todo pedido chega pelo servidor do site. `TRUST_PROXY` continua `1`, e o site precisa dizer quem é o visitante, enviando em cada pedido repassado:

| Cabeçalho | Valor |
|---|---|
| `x-proxy-secret` | o `PROXY_SECRET` |
| `x-visitor-ip` | o endereço IP do visitante |

O segredo fica só no servidor do site, nunca no navegador. Um rewrite simples não acrescenta cabeçalhos com segredo: use o proxy (middleware) do Next.js.

> **Sem esses cabeçalhos o limite por endereço é de todos juntos:** 100 senhas erradas, de qualquer pessoa, bloqueiam todos os logins por 15 minutos. Não publique o site ligado na API sem configurar isso.

### Site e API no mesmo endereço

Os cookies são `SameSite=Lax`. O site e a API precisam responder no mesmo domínio principal, ou o site precisa repassar `/api` para a API.

## 5. Primeiro dono

1. Defina `OWNER_NAME`, `OWNER_USERNAME` (letras, números e ponto) e `OWNER_PASSWORD` (6 ou mais; use uma senha longa), a senha marcada como segredo, e publique. A API cria o dono ao subir.
2. Entre pelo site com esse usuário.
3. **Apague `OWNER_PASSWORD`** das variáveis e publique de novo.

Nada muda se já existir alguém na equipe. Com a equipe vazia e um valor inválido, a API não sobe e o log diz o que corrigir. O comando `node dist/commands/createOwner.js` continua disponível no terminal do contêiner.

## 6. Conferência

- `https://SEU-DOMINIO/api/health` responde `{"status":"ok"}`.
- `https://SEU-DOMINIO/api/docs` responde 404.
- Entrar como dono pelo site, abrir uma ordem e enviar uma foto.

Para usar a página de documentação em produção por um período, defina `SWAGGER_ENABLED=true`, inclua o endereço da própria API em `APP_ORIGINS` e desligue depois.

## 7. Backup

1. Ative o **backup agendado** do PostgreSQL no Coolify, com destino S3 **fora da VPS** (**confirme no painel**). Um backup guardado na mesma máquina some junto com ela.
2. Copie também o volume das fotos. Pare o Garage durante a cópia, para os metadados ficarem consistentes:

   ```sh
   docker run --rm -v NOME_DO_VOLUME:/data:ro -v "$PWD":/backup alpine tar czf /backup/fotos.tgz -C /data .
   ```

   Se o Garage usar volumes separados para metadados e dados, copie os dois. Envie o arquivo para fora da VPS.
3. Guarde junto, em local seguro, as variáveis secretas.

## 8. Restauração

1. Pare a aplicação.
2. Banco: restaure o arquivo pelo painel, ou com `pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" arquivo.dmp` (**confirme no painel** o formato do arquivo gerado).
3. Fotos: com o Garage parado, extraia o arquivo no volume.

   ```sh
   docker run --rm -v NOME_DO_VOLUME:/data -v "$PWD":/backup alpine tar xzf /backup/fotos.tgz -C /data
   ```

4. Confira que `ACCESS_CODE_KEY` é a mesma de quando o backup foi feito e suba a aplicação.

Teste a restauração uma vez antes de precisar dela.

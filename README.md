# AutoService — APS 2

API REST para oficinas que precisam organizar clientes, veículos e ordens de serviço. O AutoService permite manter os cadastros, relacionar cada veículo ao seu proprietário e registrar o serviço, o orçamento e a situação de cada atendimento.

## Integrantes

- Augusto Fortunato
- Daniel Figueiredo
- Thiago Candido

## Tecnologias

Node.js, TypeScript, Express, Supabase JS, PostgreSQL, dotenv, HTML, CSS, JavaScript, OpenAPI 3, Swagger UI Express, Vitest, V8, Supertest, tsx e Git.

## Entidades e relacionamentos

| Entidade e tabela | Atributos principais | Relacionamento |
| --- | --- | --- |
| Cliente · `clients` | `id`, `name`, `email`, `phone`, `active` | Um cliente pode ter vários veículos. |
| Veículo · `vehicles` | `id`, `client_id`, `brand`, `model`, `year`, `license_plate`, `active` | Cada veículo pertence a um cliente e pode ter várias ordens. |
| Ordem de serviço · `service_orders` | `id`, `vehicle_id`, `description`, `amount_cents`, `status` | Cada ordem pertence a um veículo. |

As três tabelas têm chave primária UUID e carimbos `created_at` e `updated_at`. As chaves estrangeiras são `vehicles.client_id → clients.id` e `service_orders.vehicle_id → vehicles.id`. Excluir um cliente remove seus veículos e as ordens vinculadas. Excluir um veículo remove suas ordens.

## Regras de negócio

- Clientes têm nome válido, e-mail único e celular brasileiro com DDD.
- Veículos exigem um cliente existente e uma placa brasileira única. O ano vai de 1900 ao próximo ano, respeitando o mínimo conhecido de cada modelo. Combinações reconhecidas de marca e modelo são validadas.
- Uma ordem exige um veículo existente e uma descrição com até 500 caracteres. O valor é inteiro em centavos e pode começar em zero.
- Os status de uma ordem são `open`, `in_progress`, `completed` e `cancelled`. Concluir exige valor positivo. Uma ordem concluída ou cancelada conserva seu status em edições posteriores.
- Nos endpoints `PUT`, os campos omitidos conservam os valores atuais. Clientes e veículos usam `active: false` para representar inatividade.

## Estrutura do projeto

| Caminho | Responsabilidade |
| --- | --- |
| `src/models` | Tipos das entidades |
| `src/routes` | Associação de métodos e rotas |
| `src/controllers` | Recebimento de requisições e envio das respostas |
| `src/services` | Coordenação do CRUD e regras de negócio |
| `src/repositories` | Acesso ao Supabase e armazenamento isolado para prévia local e testes |
| `src/errors` | Exceções HTTP da aplicação |
| `src/config` | Ambiente, Supabase, catálogo veicular e definição OpenAPI |
| `src/tests/unit` | Testes de regras e serviços com dependências isoladas |
| `src/tests/integration` | Testes HTTP via Supertest |
| `database/schema.sql` | Tabelas, restrições e índices PostgreSQL |
| `public` | Interface de dashboard, clientes, veículos e ordens de serviço |

O fluxo principal é Route → Controller → Service → Repository. `CrudController` recebe o serviço no construtor. `CrudService` encapsula o repositório e as validações que cada entidade deve respeitar.

## Configuração e execução

Use Node.js 24 LTS para executar a aplicação e os testes.

```bash
git clone -b autoservice-parte-4 https://github.com/augustofortunato1012/APS_1_2026.git
cd APS_1_2026
npm ci
```

Copie `.env.example` para `.env` e preencha as variáveis:

| Variável | Função |
| --- | --- |
| `PORT` | Porta da aplicação, padrão `3000` |
| `SUPABASE_URL` | URL do projeto Supabase |
| `SUPABASE_KEY` | Chave secreta do projeto, usada somente pelo backend |

No SQL Editor do seu projeto Supabase, execute [database/schema.sql](database/schema.sql). O script também pode ser aplicado sobre as tabelas de clientes e veículos da APS 1. Guarde a chave no `.env`, que é ignorado pelo Git.

```bash
npm run dev
```

Abra [AutoService](http://localhost:3000/) ou [Swagger UI](http://localhost:3000/api-docs/). Para executar o compilado, use `npm run build` e depois `npm start`.

Para uma prévia local sem credenciais, use `npm run build` e `npm run preview`. Essa prévia usa dados de exemplo em memória, acessíveis apenas pela máquina local. Reiniciar o processo repõe os exemplos. Para demonstrar persistência PostgreSQL, use `npm run dev` ou `npm start` com o Supabase preenchido.

## Endpoints

| Método | Rota | Finalidade |
| --- | --- | --- |
| GET | `/api/clients` | Listar clientes |
| POST | `/api/clients` | Cadastrar cliente |
| GET | `/api/clients/:id` | Consultar cliente |
| PUT | `/api/clients/:id` | Atualizar cliente |
| DELETE | `/api/clients/:id` | Excluir cliente |
| GET | `/api/clients/:id/vehicles` | Listar veículos do cliente |
| GET | `/api/vehicles` | Listar veículos |
| POST | `/api/vehicles` | Cadastrar veículo |
| GET | `/api/vehicles/:id` | Consultar veículo |
| PUT | `/api/vehicles/:id` | Atualizar veículo |
| DELETE | `/api/vehicles/:id` | Excluir veículo |
| GET | `/api/service-orders` | Listar ordens de serviço |
| POST | `/api/service-orders` | Abrir uma ordem de serviço |
| GET | `/api/service-orders/:id` | Consultar ordem de serviço |
| PUT | `/api/service-orders/:id` | Atualizar ordem de serviço |
| DELETE | `/api/service-orders/:id` | Excluir ordem de serviço |
| GET | `/health` | Verificar se o servidor responde |
| GET | `/api-docs/` | Abrir o Swagger UI |
| GET | `/openapi.json` | Obter a especificação OpenAPI |
| GET | `/` | Abrir a interface web |

Use `Content-Type: application/json` para enviar dados. `200` indica consulta ou atualização, `201` indica criação e `204` indica exclusão com corpo vazio. Os principais erros são `400` (dados inválidos), `404` (registro não encontrado), `409` (conflito) e `500` (falha interna). Os erros da API retornam JSON com `message`.

### Exemplos JSON

**Criar cliente — `POST /api/clients`**

```json
{"name":"Marina Alves","email":"marina@example.com","phone":"(41) 99999-9999"}
```

**Atualizar cliente — `PUT /api/clients/:id`**

```json
{"active":false}
```

**Criar veículo — `POST /api/vehicles`**

```json
{"client_id":"00000000-0000-4000-8000-000000000001","brand":"Honda","model":"Civic","year":2020,"license_plate":"ABC1D23"}
```

**Atualizar veículo — `PUT /api/vehicles/:id`**

```json
{"year":2021,"active":true}
```

**Criar ordem — `POST /api/service-orders`**

```json
{"vehicle_id":"00000000-0000-4000-8000-000000000002","description":"Troca de óleo","amount_cents":15000}
```

**Concluir ordem — `PUT /api/service-orders/:id`**

```json
{"status":"completed","amount_cents":15000}
```

Substitua os UUIDs de exemplo pelos IDs retornados pelo cadastro. No Swagger, abra uma operação, selecione **Try it out**, preencha o UUID ou o JSON e clique em **Execute**. As operações executam na instância que está servindo o Swagger.

## Testes automatizados e cobertura

```bash
npm run test:unit
npm run test:integration
npm run test:coverage
```

Os testes unitários cobrem regras, normalização e falhas de repositório. Os testes de integração sobem a aplicação Express com Supertest, verificam o CRUD e os códigos HTTP das três entidades e limpam os dados em memória após cada cenário. A execução padrão usa um repositório isolado em memória e dispensa credenciais do Supabase.

A versão verificada passou em **43 testes**. A cobertura foi **96,07% de linhas**, **93,90% de instruções**, **97,91% de funções** e **91,02% de ramificações**. O comando falha se qualquer métrica ficar abaixo de 60%. O relatório HTML é gerado em `coverage/index.html`. O [resumo exportado da execução](docs/coverage-summary.json) inclui a contagem por arquivo.

Para verificar a persistência real, aplique o SQL no Supabase, preencha o .env e execute `npm run test:supabase`. O teste cria um cliente, um veículo e uma ordem fictícios, consulta os mesmos registros em outro processo e verifica a exclusão em cascata. Rode esse teste em um projeto Supabase de desenvolvimento. Ele não faz parte da suíte padrão nem do cálculo de cobertura.

O SQL habilita RLS nas três tabelas. O back-end acessa os dados com a chave secreta do projeto. Mantenha essa chave no .env local.

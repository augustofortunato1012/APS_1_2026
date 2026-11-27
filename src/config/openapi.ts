const uuid = { type: 'string', format: 'uuid' };
const date = { type: 'string', format: 'date-time' };
const specifications = [
  {
    name: 'Client', path: 'clients', label: 'Clientes',
    required: ['name', 'email', 'phone'],
    properties: {
      name: { type: 'string', maxLength: 120 },
      email: { type: 'string', format: 'email', maxLength: 150 },
      phone: { type: 'string', description: 'Celular brasileiro com DDD.' },
      active: { type: 'boolean', default: true },
    },
    create: { name: 'Marina Alves', email: 'marina@example.com', phone: '(41) 99999-9999' },
    update: { active: false },
  },
  {
    name: 'Vehicle', path: 'vehicles', label: 'Veículos',
    required: ['client_id', 'brand', 'model', 'year', 'license_plate'],
    properties: {
      client_id: uuid,
      brand: { type: 'string', maxLength: 80 },
      model: { type: 'string', maxLength: 80 },
      year: { type: 'integer', minimum: 1900, description: 'Até o próximo ano e respeitando o mínimo conhecido do modelo.' },
      license_plate: { type: 'string', pattern: '^[A-Z]{3}(?:[0-9]{4}|[0-9][A-Z][0-9]{2})$' },
      active: { type: 'boolean', default: true },
    },
    create: { client_id: '00000000-0000-4000-8000-000000000001', brand: 'Honda', model: 'Civic', year: 2020, license_plate: 'ABC1D23' },
    update: { active: false },
  },
  {
    name: 'ServiceOrder', path: 'service-orders', label: 'Ordens de serviço',
    required: ['vehicle_id', 'description'],
    properties: {
      vehicle_id: uuid,
      description: { type: 'string', minLength: 1, maxLength: 500 },
      amount_cents: { type: 'integer', minimum: 0, maximum: 2147483647, default: 0 },
      status: { type: 'string', enum: ['open', 'in_progress', 'completed', 'cancelled'], default: 'open' },
    },
    create: { vehicle_id: '00000000-0000-4000-8000-000000000002', description: 'Troca de óleo', amount_cents: 15000 },
    update: { status: 'completed', amount_cents: 15000 },
  },
];

const schema = (name: string) => ({ $ref: '#/components/schemas/' + name });
const json = (data: unknown, example?: unknown) => ({
  'application/json': { schema: data, ...(example === undefined ? {} : { example }) },
});
const error = (description: string) => ({ description, content: json(schema('Error')) });
const bad = error('Dados inválidos ou relacionamento inexistente.');
const missing = error('Registro não encontrado.');
const conflict = error('Registro duplicado ou mudança de status bloqueada.');
const unexpected = error('Erro interno.');
const id = { name: 'id', in: 'path', required: true, schema: uuid };

export const openapi = {
  openapi: '3.0.3',
  info: { title: 'AutoService API', version: '2.0.0', description: 'Gerenciamento de clientes, veículos e ordens de serviço de uma oficina.' },
  components: {
    schemas: {
      Error: { type: 'object', required: ['message'], properties: { message: { type: 'string' } } },
      ...Object.fromEntries(specifications.flatMap(({ name, properties, required }) => [
        [name, { type: 'object', required: ['id', 'created_at', 'updated_at', ...Object.keys(properties)], properties: { id: uuid, ...properties, created_at: date, updated_at: date } }],
        [name + 'Create', { type: 'object', required, properties }],
        [name + 'Update', { type: 'object', properties }],
      ])),
    },
  },
  paths: {
    '/health': { get: { summary: 'Verifica se o servidor está respondendo', responses: { 200: {
      description: 'Servidor disponível.',
      content: json({ type: 'object', properties: { status: { type: 'string' }, service: { type: 'string' } } }, { status: 'ok', service: 'AutoService API' }),
    } } } },
    '/api/clients/{id}/vehicles': { get: {
      tags: ['Clientes'], summary: 'Lista os veículos de um cliente', parameters: [id],
      responses: { 200: { description: 'Veículos do cliente.', content: json({ type: 'array', items: schema('Vehicle') }) }, 400: bad, 404: missing, 500: unexpected },
    } },
    ...Object.fromEntries(specifications.flatMap(({ name, path, label, create, update }) => {
      const tags = [label];
      const ok = { description: 'Registro encontrado ou atualizado.', content: json(schema(name)) };
      return [
        ['/api/' + path, {
          get: { tags, summary: 'Lista registros', responses: { 200: {
            description: 'Lista de registros.', content: json({ type: 'array', items: schema(name) }),
          }, 500: unexpected } },
          post: { tags, summary: 'Cria um registro', requestBody: { required: true, content: json(schema(name + 'Create'), create) },
            responses: { 201: { description: 'Registro criado.', content: json(schema(name)) }, 400: bad, 409: conflict, 500: unexpected } },
        }],
        ['/api/' + path + '/{id}', {
          parameters: [id],
          get: { tags, summary: 'Consulta por UUID', responses: { 200: ok, 400: bad, 404: missing, 500: unexpected } },
          put: { tags, summary: 'Atualiza os campos enviados', requestBody: { required: true, content: json(schema(name + 'Update'), update) },
            responses: { 200: ok, 400: bad, 404: missing, 409: conflict, 500: unexpected } },
          delete: { tags, summary: 'Exclui um registro', responses: { 204: { description: 'Registro excluído.' }, 400: bad, 404: missing, 500: unexpected } },
        }],
      ];
    })),
  },
};

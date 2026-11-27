import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import app from '../../app.js';

const api = request(app);
const clients = '/api/clients';
const vehicles = '/api/vehicles';
const orders = '/api/service-orders';
const unknownId = '00000000-0000-4000-8000-000000000001';
const payload = { name: 'Cliente Teste', email: 'teste@example.com', phone: '(41) 99999-9999' };
const createdClients = new Set<string>();

async function createClient() {
  const response = await api.post(clients).send(payload).expect(201);
  createdClients.add(response.body.id);
  return response.body;
}

async function createVehicle() {
  const client = await createClient();
  const data = { client_id: client.id, brand: 'Honda', model: 'Civic', year: 2020, license_plate: 'ABC1D23' };
  const response = await api.post(vehicles).send(data).expect(201);
  return { client, vehicle: response.body, data };
}

afterEach(async () => {
  for (const id of createdClients) await api.delete(clients + '/' + id);
  createdClients.clear();
});

describe('API REST de clientes', () => {
  it('cria, lista, consulta, atualiza e exclui um cliente', async () => {
    const client = await createClient();
    expect(client).toMatchObject({ ...payload, active: true });
    expect(client.id).toMatch(/^[0-9a-f-]{36}$/i);
    const route = clients + '/' + client.id;
    expect((await api.get(clients).expect('Content-Type', /json/).expect(200)).body).toEqual([client]);
    expect((await api.get(route).expect(200)).body).toEqual(client);
    expect((await api.put(route).send({ active: false }).expect(200)).body.active).toBe(false);
    await api.delete(route).expect(204, '');
    await api.get(route).expect(404);
  });
  it('rejeita entradas inválidas, duplicidade, UUID inválido e JSON malformado', async () => {
    await createClient();
    await api.post(clients).send(payload).expect(409);
    await api.post(clients).send({ ...payload, phone: '000' }).expect(400);
    await api.post(clients).send([]).expect(400);
    await api.get(clients + '/x').expect(400);
    await api.put(clients + '/' + unknownId).send({ active: false }).expect(404);
    await api.post(clients).set('Content-Type', 'application/json').send('{').expect(400, { message: 'JSON inválido.' });
  });
});

describe('API REST de veículos', () => {
  it('cria, lista, consulta, atualiza e exclui um veículo com vínculo ao cliente', async () => {
    const { client, vehicle, data } = await createVehicle();
    expect(vehicle).toMatchObject(data);
    const route = vehicles + '/' + vehicle.id;
    expect((await api.get(vehicles).expect(200)).body).toEqual([vehicle]);
    expect((await api.get(route).expect(200)).body).toEqual(vehicle);
    expect((await api.get(clients + '/' + client.id + '/vehicles').expect(200)).body).toEqual([vehicle]);
    expect((await api.put(route).send({ active: false }).expect(200)).body.active).toBe(false);
    await api.post(vehicles).send(data).expect(409);
    await api.post(vehicles).send({ ...data, client_id: unknownId }).expect(400);
    await api.delete(route).expect(204, '');
    await api.get(route).expect(404);
  });
});

describe('API REST de ordens de serviço', () => {
  it('cria, lista, consulta, conclui e exclui uma ordem', async () => {
    const { vehicle } = await createVehicle();
    const data = { vehicle_id: vehicle.id, description: 'Troca de óleo' };
    const order = (await api.post(orders).send(data).expect(201)).body;
    expect(order).toMatchObject({ ...data, status: 'open', amount_cents: 0 });
    const route = orders + '/' + order.id;
    expect((await api.get(orders).expect(200)).body).toEqual([order]);
    expect((await api.get(route).expect(200)).body).toEqual(order);
    await api.put(route).send({ status: 'completed' }).expect(400);
    const change = { status: 'completed', amount_cents: 18000 };
    expect((await api.put(route).send(change).expect(200)).body).toMatchObject(change);
    await api.put(route).send({ status: 'open' }).expect(409);
    await api.delete(route).expect(204, '');
    await api.get(route).expect(404);
  });
  it('rejeita veículo inexistente e exclui em cascata ao apagar o cliente', async () => {
    const { client, vehicle } = await createVehicle();
    await api.post(orders).send({ vehicle_id: unknownId, description: 'Revisão' }).expect(400);
    const order = (await api.post(orders).send({ vehicle_id: vehicle.id, description: 'Revisão' }).expect(201)).body;
    await api.delete(clients + '/' + client.id).expect(204);
    await api.get(vehicles + '/' + vehicle.id).expect(404);
    await api.get(orders + '/' + order.id).expect(404);
  });
});

describe('Documentação e rotas auxiliares', () => {
  it('serve saúde da aplicação, Swagger e definição OpenAPI das três entidades', async () => {
    await api.get('/health').expect(200, { status: 'ok', service: 'AutoService API' });
    const spec = (await api.get('/openapi.json').expect(200)).body;
    for (const route of [clients, vehicles, orders]) {
      expect(Object.keys(spec.paths[route])).toEqual(['get', 'post']);
      expect(Object.keys(spec.paths[route + '/{id}'])).toEqual(['parameters', 'get', 'put', 'delete']);
    }
    await api.get('/api-docs/').expect(200).expect(/Swagger UI/);
    await api.get('/').expect(200).expect(/AutoService/);
    await api.get('/api/indisponivel').expect(404);
  });
});

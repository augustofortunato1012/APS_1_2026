import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { test } from 'node:test';
import 'dotenv/config';
import request from 'supertest';

const run = promisify(execFile);

test('Persiste cliente, veículo e ordem no Supabase e exclui em cascata', { timeout: 45000 }, async () => {
  assert.ok(process.env.SUPABASE_URL && process.env.SUPABASE_KEY, 'Configure o Supabase no .env.');
  delete process.env.AUTOSERVICE_TEST_MEMORY;
  const { app } = await import('../dist/app.js');
  const api = request(app);
  const clientData = {
    name: 'Cliente de Teste APS',
    email: `aps-${randomUUID()}@example.com`,
    phone: '(41) 99999-9999',
  };

  const created = await api.post('/api/clients').send(clientData).expect(201);
  const client = `/api/clients/${created.body.id}`;
  let removed = false;
  try {
    const plate = Array.from(randomBytes(7), (byte, index) =>
      index < 3 || index === 4 ? String.fromCharCode(65 + byte % 26) : String(byte % 10)).join('');
    const { body: vehicle } = await api.post('/api/vehicles').send({
      client_id: created.body.id, brand: 'Honda', model: 'Civic', year: 2020, license_plate: plate,
    }).expect(201);
    const { body: order } = await api.post('/api/service-orders').send({
      vehicle_id: vehicle.id, description: 'Revisao APS', amount_cents: 15000,
    }).expect(201);
    await api.put(`/api/service-orders/${order.id}`).send({ status: 'completed' }).expect(200);

    const checks = [
      [client, 'email', clientData.email],
      [`/api/vehicles/${vehicle.id}`, 'client_id', created.body.id],
      [`/api/service-orders/${order.id}`, 'status', 'completed'],
    ];
    const reader = `
      import assert from 'node:assert/strict';
      import request from 'supertest';
      import { app } from './dist/app.js';
      for (const [path, field, value] of JSON.parse(process.argv[1])) {
        const result = await request(app).get(path).expect(200);
        assert.equal(result.body[field], value);
      }
    `;
    await run(process.execPath, ['--input-type=module', '--eval', reader, JSON.stringify(checks)], { timeout: 15000 });

    await api.delete(client).expect(204);
    removed = true;
    await api.get(client).expect(404);
    await api.get(`/api/vehicles/${vehicle.id}`).expect(404);
    await api.get(`/api/service-orders/${order.id}`).expect(404);
  } finally {
    if (!removed) await api.delete(client).expect(204);
  }
});

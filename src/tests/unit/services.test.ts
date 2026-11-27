import { describe, expect, it, vi } from 'vitest';
import { CrudService } from '../../services/CrudService.js';
import { validateClient, validateOrder, validateVehicle } from '../../services/validation.js';
import type { ServiceOrder } from '../../models/ServiceOrder.js';

const vehicleId = '00000000-0000-4000-8000-000000000001';
const clientId = '00000000-0000-4000-8000-000000000002';
const order = { vehicle_id: vehicleId, description: 'Troca de óleo' };
const client = { name: ' Maria Alves ', email: 'MARIA@example.com', phone: '41999999999' };
const vehicle = { client_id: clientId, brand: 'Honda', model: 'Civic', year: 2020, license_plate: 'abc1d23' };

describe('Regras de cliente', () => {
  it('normaliza nome, e-mail e celular e ativa o cadastro por padrão', () => {
    expect(validateClient(client)).toEqual({
      name: 'Maria Alves', email: 'maria@example.com', phone: '(41) 99999-9999', active: true,
    });
  });
  it.each([
    { name: '123' }, { email: '' }, { email: 'inválido' }, { email: 'a'.repeat(151) + '@example.com' },
    { phone: 'ab' }, { phone: '4199999' }, { phone: '00999999999' }, { phone: '41899999999' }, { active: 'true' },
  ])('rejeita dados inválidos: %j', (patch) => {
    expect(() => validateClient({ ...client, ...patch })).toThrow();
  });
});

describe('Regras de veículo', () => {
  it('normaliza a placa e permite modelo manual', () => {
    expect(validateVehicle({ ...vehicle, brand: 'Marca Exemplo', model: 'Modelo Exemplo' }))
      .toMatchObject({ license_plate: 'ABC1D23', active: true });
  });
  it.each([
    { client_id: 'x' }, { brand: '123' }, { brand: 'a'.repeat(81) }, { model: '?' },
    { model: 'a'.repeat(81) }, { model: 'Corolla' }, { year: 1960 }, { year: 1899 },
    { year: 2035 }, { year: '2020' }, { year: 2020.5 }, { license_plate: 'inválida' }, { active: 1 },
  ])('rejeita dados inválidos: %j', (patch) => {
    expect(() => validateVehicle({ ...vehicle, ...patch })).toThrow();
  });
});

describe('Regras de ordem de serviço', () => {
  it('define ordem aberta, sem orçamento, por padrão', () => {
    expect(validateOrder(order)).toEqual({ ...order, amount_cents: 0, status: 'open' });
  });
  it.each([
    { vehicle_id: 'x' }, { description: ' ' }, { description: 'a'.repeat(501) }, { status: 'x' },
    { amount_cents: -1 }, { amount_cents: '10' }, { amount_cents: 1.5 }, { amount_cents: 2147483648 },
    { status: 'completed', amount_cents: 0 },
  ])('rejeita dados inválidos: %j', (patch) => {
    expect(() => validateOrder({ ...order, ...patch })).toThrow();
  });
  it.each(['completed', 'cancelled'] as const)('impede reabertura de ordem em status %s', (status) => {
    const existing: ServiceOrder = {
      ...order, id: clientId, amount_cents: 15000, status, created_at: '', updated_at: '',
    };
    expect(() => validateOrder({ status: 'open' }, existing)).toThrow('encerrada');
    expect(validateOrder({ description: 'Descrição ajustada' }, existing).status).toBe(status);
  });
  it('valida antes de chamar a persistência e propaga falhas do repositório', async () => {
    const repository = { list: vi.fn(), get: vi.fn(), insert: vi.fn(), update: vi.fn(), remove: vi.fn() };
    const service = new CrudService<ServiceOrder>(repository, 'Ordem', validateOrder, 'Duplicada', 'Veículo ausente');
    await expect(service.create({ ...order, amount_cents: -1 })).rejects.toMatchObject({ status: 400 });
    expect(repository.insert).not.toHaveBeenCalled();
    repository.insert.mockResolvedValue({ data: null, error: { code: '23503', message: 'foreign key' } });
    await expect(service.create(order)).rejects.toMatchObject({ status: 400, message: 'Veículo ausente' });
    repository.list.mockResolvedValue({ data: null, error: { code: 'OTHER', message: 'Banco indisponível' } });
    await expect(service.list()).rejects.toThrow('Banco indisponível');
  });
});

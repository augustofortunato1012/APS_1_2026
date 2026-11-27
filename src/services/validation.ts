import { getVehicleModelMismatch, getVehicleYearMinimum } from '../config/vehicleYearMinimums.js';
import { ApiError } from '../errors/ApiError.js';
import type { Client } from '../models/Client.js';
import type { Vehicle } from '../models/Vehicle.js';
import type { OrderStatus, ServiceOrder } from '../models/ServiceOrder.js';
import { isUuid } from './CrudService.js';

type Input = Record<string, unknown>;
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const value = <T>(input: Input, key: string, fallback: T) => input[key] === undefined ? fallback : input[key];

function activeValue(input: Input, fallback: boolean) {
  const active = value(input, 'active', fallback);
  if (typeof active !== 'boolean') throw new ApiError(400, 'O campo active deve ser booleano.');
  return active;
}

const validBrazilianDdds = new Set([
  '11', '12', '13', '14', '15', '16', '17', '18', '19',
  '21', '22', '24', '27', '28',
  '31', '32', '33', '34', '35', '37', '38',
  '41', '42', '43', '44', '45', '46', '47', '48', '49',
  '51', '53', '54', '55',
  '61', '62', '63', '64', '65', '66', '67', '68', '69',
  '71', '73', '74', '75', '77', '79',
  '81', '82', '83', '84', '85', '86', '87', '88', '89',
  '91', '92', '93', '94', '95', '96', '97', '98', '99',
]);

function isValidClientName(name: string): boolean {
  return name.length <= 120 && /\p{L}/u.test(name) && /^[\p{L}\p{M}\s'’.\-]+$/u.test(name);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@.][^\s@]*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(email);
}

function normalizePhone(value: string): { phone: string; message: string | null } {
  if (!/^[\d()\s-]+$/.test(value)) {
    return { phone: '', message: 'Informe um telefone válido no formato (99) 99999-9999.' };
  }
  const digits = value.replace(/\D/g, '');
  if (!/^\d{11}$/.test(digits)) {
    return { phone: '', message: 'Informe um telefone válido no formato (99) 99999-9999.' };
  }
  if (!validBrazilianDdds.has(digits.slice(0, 2))) {
    return { phone: '', message: 'Informe um DDD brasileiro válido.' };
  }
  if (digits[2] !== '9') {
    return { phone: '', message: 'Informe um telefone válido no formato (99) 99999-9999.' };
  }
  return { phone: `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`, message: null };
}

function getYearValidationMessage(value: unknown, brand: string, model: string): string | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return 'Informe um ano inteiro válido.';
  }

  if (value < 1900) {
    return 'O ano deve ser igual ou posterior a 1900.';
  }

  if (value > new Date().getFullYear() + 1) {
    return 'O ano não pode ser posterior ao próximo ano.';
  }

  const minimum = getVehicleYearMinimum(brand, model);
  if (minimum && value < minimum.year) {
    return `O ${minimum.brand} ${minimum.model} deve possuir ano igual ou posterior a ${minimum.year}.`;
  }

  return null;
}

function normalizeLicensePlate(value: string): string {
  return value.trim().toUpperCase();
}

function isValidLicensePlate(value: string): boolean {
  return /^[A-Z]{3}(?:[0-9]{4}|[0-9][A-Z][0-9]{2})$/.test(value);
}

export function validateClient(input: Input, existing?: Client) {
  const name = text(value(input, 'name', existing?.name));
  const email = text(value(input, 'email', existing?.email)).toLowerCase();
  const phone = normalizePhone(text(value(input, 'phone', existing?.phone)));
  if (!isValidClientName(name)) throw new ApiError(400, 'Informe um nome válido.');
  if (!email || email.length > 150 || !isValidEmail(email)) throw new ApiError(400, 'Informe um e-mail válido.');
  if (phone.message) throw new ApiError(400, phone.message);
  return { name, email, phone: phone.phone, active: activeValue(input, existing?.active ?? true) };
}

export function validateVehicle(input: Input, existing?: Vehicle) {
  const client_id = text(value(input, 'client_id', existing?.client_id));
  const brand = text(value(input, 'brand', existing?.brand));
  const model = text(value(input, 'model', existing?.model));
  const license_plate = normalizeLicensePlate(text(value(input, 'license_plate', existing?.license_plate)));
  const year = value(input, 'year', existing?.year);
  if (!isUuid(client_id)) throw new ApiError(400, 'Informe o identificador do cliente.');
  if (!/\p{L}/u.test(brand) || brand.length > 80) throw new ApiError(400, 'Informe uma marca válida.');
  if (!/[\p{L}\p{N}]/u.test(model) || model.length > 80) throw new ApiError(400, 'Informe um modelo válido.');
  const mismatch = getVehicleModelMismatch(brand, model);
  if (mismatch) throw new ApiError(400, `O modelo ${mismatch.model} não pertence à marca ${mismatch.requestedBrand}.`);
  const yearError = getYearValidationMessage(year, brand, model);
  if (yearError) throw new ApiError(400, yearError);
  if (!isValidLicensePlate(license_plate)) throw new ApiError(400, 'Informe uma placa brasileira válida.');
  return { client_id, brand, model, year: Number(year), license_plate, active: activeValue(input, existing?.active ?? true) };
}

const statuses: ReadonlySet<unknown> = new Set<OrderStatus>(['open', 'in_progress', 'completed', 'cancelled']);

export function validateOrder(input: Input, existing?: ServiceOrder) {
  const vehicle_id = text(value(input, 'vehicle_id', existing?.vehicle_id));
  const description = text(value(input, 'description', existing?.description));
  const status = value(input, 'status', existing?.status ?? 'open');
  const amount_cents = value(input, 'amount_cents', existing?.amount_cents ?? 0);
  if (!isUuid(vehicle_id)) throw new ApiError(400, 'Informe o identificador do veículo.');
  if (!description || description.length > 500) throw new ApiError(400, 'Informe uma descrição de até 500 caracteres.');
  if (!statuses.has(status)) throw new ApiError(400, 'Status da ordem inválido.');
  if (typeof amount_cents !== 'number' || !Number.isInteger(amount_cents) || amount_cents < 0 || amount_cents > 2147483647) {
    throw new ApiError(400, 'Informe um valor inteiro e não negativo em centavos.');
  }
  if (existing && (existing.status === 'completed' || existing.status === 'cancelled') && status !== existing.status) {
    throw new ApiError(409, 'Uma ordem encerrada não pode mudar de status.');
  }
  if (status === 'completed' && amount_cents === 0) {
    throw new ApiError(400, 'Informe um valor positivo para concluir a ordem.');
  }
  return { vehicle_id, description, status: status as OrderStatus, amount_cents };
}

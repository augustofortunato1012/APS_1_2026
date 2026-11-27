import { ApiError } from '../errors/ApiError.js';
import type { Repository, Fields } from '../repositories/records.js';
import type { Client } from '../models/Client.js';
import type { Vehicle } from '../models/Vehicle.js';
import type { ServiceOrder } from '../models/ServiceOrder.js';

type Row = Client | Vehicle | ServiceOrder;
type Input = Record<string, unknown>;
type Failure = { code: string; message: string };

export function isUuid(value: string) {
  return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}

export class CrudService<T extends Row> {
  constructor(
    private readonly repository: Repository<T>,
    private readonly label: string,
    private readonly validate: (input: Input, existing?: T) => Fields<T>,
    private readonly conflict: string,
    private readonly invalidRelation: string,
  ) {}

  private unwrap<R>(result: { data: R | null; error: Failure | null }) {
    if (result.error?.code === '23505') throw new ApiError(409, this.conflict);
    if (result.error?.code === '23503') throw new ApiError(400, this.invalidRelation);
    if (result.error) throw new Error(result.error.message);
    if (result.data === null) throw new ApiError(404, this.label + ' não encontrado(a).');
    return result.data;
  }

  private checkId(id: string) {
    if (!isUuid(id)) throw new ApiError(400, 'Identificador inválido.');
  }

  private input(body: unknown) {
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      throw new ApiError(400, 'Envie um objeto JSON.');
    }
    return body as Input;
  }

  async list(parent?: Parameters<Repository<T>['list']>[0]) {
    return this.unwrap(await this.repository.list(parent));
  }

  async get(id: string) {
    this.checkId(id);
    return this.unwrap(await this.repository.get(id));
  }

  async create(body: unknown) {
    return this.unwrap(await this.repository.insert(this.validate(this.input(body))));
  }

  async update(id: string, body: unknown) {
    const existing = await this.get(id);
    return this.unwrap(await this.repository.update(id, this.validate(this.input(body), existing)));
  }

  async remove(id: string) {
    this.checkId(id);
    this.unwrap(await this.repository.remove(id));
  }
}

import { randomUUID } from 'node:crypto';
import type { Client } from '../models/Client.js';
import type { Vehicle } from '../models/Vehicle.js';

import type { ServiceOrder } from '../models/ServiceOrder.js';

type Row = Client | Vehicle | ServiceOrder;
export type Fields<T extends Row> = Omit<T, 'id' | 'created_at' | 'updated_at'>;
type Table = 'clients' | 'vehicles' | 'service_orders';
type DbError = { code: string; message: string };
type Result<T> = { data: T | null; error: DbError | null };

export interface Repository<T extends Row> {
  list(parent?: { column: 'client_id' | 'vehicle_id'; id: string }): Promise<Result<T[]>>;
  get(id: string): Promise<Result<T>>;
  insert(fields: Fields<T>): Promise<Result<T>>;
  update(id: string, fields: Fields<T>): Promise<Result<T>>;
  remove(id: string): Promise<Result<{ id: string }>>;
}

export const preview = process.argv.includes('--preview');
const supabase = preview || process.env.AUTOSERVICE_TEST_MEMORY === '1'
  ? null : (await import('../config/supabase.js')).supabase;
const clients = new Map<string, Client>();
const vehicles = new Map<string, Vehicle>();
const orders = new Map<string, ServiceOrder>();

function createStore<T extends Row>(
  table: Table, rows: Map<string, T>, duplicate?: (row: T, fields: Fields<T>) => boolean,
): Repository<T> {
  function constraint(fields: Fields<T>, id?: string) {
    if ('client_id' in fields && !clients.has(String(fields.client_id))) {
      return { code: '23503', message: 'Cliente não encontrado.' };
    }
    if ('vehicle_id' in fields && !vehicles.has(String(fields.vehicle_id))) {
      return { code: '23503', message: 'Veículo não encontrado.' };
    }
    if (duplicate && [...rows.values()].some((row) => row.id !== id && duplicate(row, fields))) {
      return { code: '23505', message: 'Registro duplicado.' };
    }
    return null;
  }

  return {
    async list(parent) {
      if (supabase) {
        const query = supabase.from(table).select('*');
        if (parent) query.eq(parent.column, parent.id);
        return await query.order('created_at', { ascending: false });
      }
      const data = [...rows.values()].reverse().filter((row) =>
        !parent || (parent.column in row && (row as unknown as Record<string, unknown>)[parent.column] === parent.id));
      return { data, error: null };
    },
    async get(id: string) {
      if (supabase) return await supabase.from(table).select('*').eq('id', id).maybeSingle();
      return { data: rows.get(id) ?? null, error: null };
    },
    async insert(fields: Fields<T>) {
      if (supabase) return await supabase.from(table).insert<Record<string, unknown>>({ ...fields }).select('*').single();
      const error = constraint(fields);
      if (error) return { data: null, error };
      const now = new Date().toISOString();
      const data = { ...fields, id: randomUUID(), created_at: now, updated_at: now } as T;
      rows.set(data.id, data);
      return { data, error: null };
    },
    async update(id: string, fields: Fields<T>) {
      const updated_at = new Date().toISOString();
      if (supabase) {
        return await supabase.from(table).update({ ...fields, updated_at }).eq('id', id).select('*').maybeSingle();
      }
      const existing = rows.get(id);
      if (!existing) return { data: null, error: null };
      const error = constraint(fields, id);
      if (error) return { data: null, error };
      const data = { ...existing, ...fields, updated_at };
      rows.set(id, data);
      return { data, error: null };
    },
    async remove(id: string) {
      if (supabase) return await supabase.from(table).delete().eq('id', id).select('id').maybeSingle();
      if (!rows.delete(id)) return { data: null, error: null };
      if (table === 'clients') {
        for (const [vehicleId, vehicle] of vehicles) {
          if (vehicle.client_id === id) {
            vehicles.delete(vehicleId);
            removeVehicleOrders(vehicleId);
          }
        }
      }
      if (table === 'vehicles') removeVehicleOrders(id);
      return { data: { id }, error: null };
    },
  };
}

export const clientStore = createStore('clients', clients, (row, fields) => row.email === fields.email);
export const vehicleStore = createStore('vehicles', vehicles, (row, fields) => row.license_plate === fields.license_plate);

export const orderStore = createStore('service_orders', orders);

function removeVehicleOrders(vehicleId: string) {
  for (const [orderId, order] of orders) {
    if (order.vehicle_id === vehicleId) orders.delete(orderId);
  }
}

export type OrderStatus = 'open' | 'in_progress' | 'completed' | 'cancelled';

export interface ServiceOrder {
  id: string;
  vehicle_id: string;
  description: string;
  amount_cents: number;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
}

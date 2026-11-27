import type { RequestHandler } from 'express';
import { clients, vehicles } from '../services/records.js';
import { CrudController } from './CrudController.js';

export const clientController = new CrudController(clients);
export const listClientVehicles: RequestHandler<{ id: string }> = async (req, res, next) => {
  try {
    const { id } = req.params;
    await clients.get(id);
    res.json(await vehicles.list({ column: 'client_id', id }));
  } catch (error) { next(error); }
};

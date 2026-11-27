import { orders } from '../services/records.js';
import { CrudController } from './CrudController.js';

export const orderController = new CrudController(orders);

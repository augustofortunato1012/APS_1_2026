import { vehicles } from '../services/records.js';
import { CrudController } from './CrudController.js';

export const vehicleController = new CrudController(vehicles);

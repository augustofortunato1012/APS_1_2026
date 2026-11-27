import { vehicleController } from '../controllers/vehicleController.js';
import { crudRoutes } from './crudRoutes.js';

const router = crudRoutes(vehicleController);
export default router;

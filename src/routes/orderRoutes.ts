import { orderController } from '../controllers/orderController.js';
import { crudRoutes } from './crudRoutes.js';

const router = crudRoutes(orderController);
export default router;

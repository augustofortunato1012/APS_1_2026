import { clientController, listClientVehicles } from '../controllers/clientController.js';
import { crudRoutes } from './crudRoutes.js';

const router = crudRoutes(clientController);
router.get('/:id/vehicles', listClientVehicles);
export default router;

import { Router } from 'express';
import type { CrudController } from '../controllers/CrudController.js';

export function crudRoutes(controller: CrudController) {
  const router = Router();
  router.get('/', controller.list);
  router.post('/', controller.create);
  router.get('/:id', controller.get);
  router.put('/:id', controller.update);
  router.delete('/:id', controller.remove);
  return router;
}

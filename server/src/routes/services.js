import { Router } from 'express';
import {
  createServiceController,
  deleteServiceController,
  getService,
  listServiceChecks,
  listServices,
  updateServiceController,
} from '../controllers/serviceController.js';
import { requireAuthentication } from '../middleware/requireAuthentication.js';
import { validateBody } from '../middleware/validateBody.js';
import {
  createServiceSchema,
  updateServiceSchema,
} from '../validators/services.js';

const router = Router();

router.use(requireAuthentication);
router.get('/', listServices);
router.post('/', validateBody(createServiceSchema), createServiceController);
router.get('/:id/checks', listServiceChecks);
router.get('/:id', getService);
router.patch(
  '/:id',
  validateBody(updateServiceSchema),
  updateServiceController,
);
router.delete('/:id', deleteServiceController);

export default router;

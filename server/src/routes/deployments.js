import { Router } from 'express';
import {
  createDeployment,
  listDeployments,
} from '../controllers/deploymentController.js';
import { validateBody } from '../middleware/validateBody.js';
import { createDeploymentSchema } from '../validators/deployments.js';

const router = Router({ mergeParams: true });

router.get('/', listDeployments);
router.post('/', validateBody(createDeploymentSchema), createDeployment);

export default router;

import { Router } from 'express';
import {
  addIncidentNoteController,
  createIncident,
  getIncident,
  getStats,
  listIncidents,
  updateIncidentController,
} from '../controllers/incidentController.js';
import { requireAuthentication } from '../middleware/requireAuthentication.js';
import { validateBody } from '../middleware/validateBody.js';
import {
  createIncidentSchema,
  incidentNoteSchema,
  updateIncidentSchema,
} from '../validators/incidents.js';

const router = Router();

router.get('/stats', requireAuthentication, getStats);
router.get('/incidents', requireAuthentication, listIncidents);
router.post(
  '/incidents',
  requireAuthentication,
  validateBody(createIncidentSchema),
  createIncident,
);
router.get('/incidents/:id', requireAuthentication, getIncident);
router.patch(
  '/incidents/:id',
  requireAuthentication,
  validateBody(updateIncidentSchema),
  updateIncidentController,
);
router.post(
  '/incidents/:id/notes',
  requireAuthentication,
  validateBody(incidentNoteSchema),
  addIncidentNoteController,
);

export default router;

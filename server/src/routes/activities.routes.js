import { Router } from 'express';
import {
  createActivity,
  deleteActivity,
  getActivities,
  getActivityById,
  getActivityHistory,
  healthCheck,
  logActivityCheckIn,
  removeActivityCheckIn,
  updateActivity,
} from '../controllers/activities.controller.js';

const router = Router();

router.get('/health', healthCheck);

router.get('/activities/history', getActivityHistory);
router.get('/activities', getActivities);
router.post('/activities', createActivity);
router.post('/activities/:id/logs', logActivityCheckIn);
router.delete('/activities/:id/logs', removeActivityCheckIn);
router.get('/activities/:id', getActivityById);
router.patch('/activities/:id', updateActivity);
router.delete('/activities/:id', deleteActivity);

export default router;

import { Router } from 'express';
import authRoutes from './authRoutes.js';
import userRoutes from './userRoutes.js';
import examRoutes from './examRoutes.js';
import questionRoutes from './questionRoutes.js';
import resultRoutes from './resultRoutes.js';
import adminRoutes from './adminRoutes.js';
import developerRoutes from '../modules/developer/developer.routes.js';
import { maintenanceMiddleware } from '../modules/developer/developer.middleware.js';

const router = Router();

router.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'CodeAssess API is healthy',
    timestamp: new Date().toISOString(),
  });
});

// Developer Control Center API (isolated auth & unaffected by maintenance mode)
router.use('/developer', developerRoutes);

// Maintenance mode gate for standard application routes
router.use(maintenanceMiddleware);

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/exams', examRoutes);
router.use('/questions', questionRoutes);
router.use('/results', resultRoutes);
router.use('/admin', adminRoutes);
router.use('/faculty', adminRoutes);

export default router;

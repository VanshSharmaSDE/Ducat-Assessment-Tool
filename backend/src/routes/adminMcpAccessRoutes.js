import { Router } from 'express';
import { authenticateUser, requireAdmin } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { Batch } from '../models/Batch.js';
import { logger } from '../utils/logger.js';

const router = Router();

router.use(authenticateUser, requireAdmin);

// GET /api/admin/faculty-mcp — list faculty with MCP flag & filter metadata
router.get('/', async (_req, res, next) => {
  try {
    const [faculties, batches] = await Promise.all([
      User.find({ role: 'FACULTY' })
        .select('name email facultyId organization technology technologies isActive mcpEnabled createdAt')
        .sort({ name: 1 })
        .lean(),
      Batch.find({ isActive: true })
        .select('name organization technology createdBy assignedFaculties')
        .lean(),
    ]);

    const facultyBatchMap = new Map();
    const orgSet = new Set();
    const techSet = new Set();
    const batchNameSet = new Set();

    for (const b of batches) {
      if (b.name) batchNameSet.add(b.name);
      if (b.organization) orgSet.add(b.organization);
      if (b.technology) techSet.add(b.technology);

      const ownerIds = new Set();
      if (b.createdBy) ownerIds.add(String(b.createdBy));
      if (Array.isArray(b.assignedFaculties)) {
        b.assignedFaculties.forEach((id) => ownerIds.add(String(id)));
      }
      for (const fid of ownerIds) {
        if (!facultyBatchMap.has(fid)) facultyBatchMap.set(fid, new Set());
        facultyBatchMap.get(fid).add(b.name);
      }
    }

    const enriched = faculties.map((f) => {
      if (f.organization) orgSet.add(f.organization);
      if (f.technology) techSet.add(f.technology);
      if (Array.isArray(f.technologies)) {
        f.technologies.forEach((t) => t && techSet.add(t));
      }
      return {
        _id: f._id,
        name: f.name,
        email: f.email || '',
        facultyId: f.facultyId || '',
        organization: f.organization || '',
        technology: f.technology || '',
        technologies: f.technologies || [],
        batches: [...(facultyBatchMap.get(String(f._id)) || [])],
        isActive: Boolean(f.isActive),
        mcpEnabled: Boolean(f.mcpEnabled),
      };
    });

    res.status(200).json({
      success: true,
      data: {
        faculty: enriched,
        filters: {
          organizations: [...orgSet].sort(),
          technologies: [...techSet].sort(),
          batches: [...batchNameSet].sort(),
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/admin/faculty-mcp/:id — enable or disable MCP for a faculty member
router.patch('/:id', async (req, res, next) => {
  try {
    const mcpEnabled = Boolean(req.body?.mcpEnabled);
    const faculty = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'FACULTY' },
      { $set: { mcpEnabled } },
      { new: true }
    ).select('name email facultyId organization mcpEnabled');

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty user not found.',
      });
    }

    logger.info(
      `[ADMIN MCP ACCESS] admin=${req.user.email || req.user._id} faculty=${faculty.email || faculty.facultyId} mcpEnabled=${mcpEnabled}`
    );

    res.status(200).json({
      success: true,
      message: `MCP ${mcpEnabled ? 'enabled' : 'disabled'} for ${faculty.name}.`,
      data: { faculty },
    });
  } catch (error) {
    next(error);
  }
});

export default router;

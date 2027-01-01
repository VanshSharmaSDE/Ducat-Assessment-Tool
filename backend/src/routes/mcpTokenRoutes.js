import { Router } from 'express';
import { authenticateUser } from '../middleware/auth.js';
import { McpToken } from '../models/McpToken.js';

const router = Router();

function requireFacultyOnly(req, res, next) {
  if (!req.user || req.user.role !== 'FACULTY') {
    return res.status(403).json({
      success: false,
      message: 'MCP connections are currently available for Faculty accounts only.',
      errorCode: 'FORBIDDEN',
    });
  }
  if (!req.user.mcpEnabled) {
    return res.status(403).json({
      success: false,
      message: 'MCP access is not enabled for your faculty account. Contact your administrator to enable it.',
      errorCode: 'MCP_DISABLED',
    });
  }
  next();
}

router.use(authenticateUser, requireFacultyOnly);

// GET /api/mcp-tokens — List faculty's MCP tokens (never exposes tokenHash)
router.get('/', async (req, res, next) => {
  try {
    const tokens = await McpToken.find({ userId: req.user._id, isRevoked: false })
      .select('label tokenPrefix lastUsedAt createdAt')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: { tokens },
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/mcp-tokens — Generate a new MCP token (rawToken returned ONCE)
router.post('/', async (req, res, next) => {
  try {
    const label =
      typeof req.body?.label === 'string' && req.body.label.trim()
        ? req.body.label.trim().slice(0, 80)
        : 'Claude / ChatGPT Connection';

    const { rawToken, tokenHash, tokenPrefix } = McpToken.generateToken();

    const doc = await McpToken.create({
      userId: req.user._id,
      label,
      tokenHash,
      tokenPrefix,
    });

    res.status(201).json({
      success: true,
      message: 'MCP token generated. Copy it now — it will not be shown again.',
      data: {
        token: {
          _id: doc._id,
          label: doc.label,
          tokenPrefix: doc.tokenPrefix,
          lastUsedAt: doc.lastUsedAt,
          createdAt: doc.createdAt,
        },
        rawToken,
      },
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/mcp-tokens/:id — Revoke an MCP token
router.delete('/:id', async (req, res, next) => {
  try {
    const doc = await McpToken.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id, isRevoked: false },
      { $set: { isRevoked: true, revokedAt: new Date() } },
      { new: true }
    );

    if (!doc) {
      return res.status(404).json({
        success: false,
        message: 'MCP token not found or already revoked.',
      });
    }

    res.status(200).json({
      success: true,
      message: 'MCP token revoked successfully.',
    });
  } catch (error) {
    next(error);
  }
});

export default router;

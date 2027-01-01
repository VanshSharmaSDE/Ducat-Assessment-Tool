import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { McpToken } from '../models/McpToken.js';
import { User } from '../models/User.js';
import { createFacultyMcpServer } from './facultyMcpServer.js';
import { logger } from '../utils/logger.js';

/**
 * Authenticates a Bearer sk_mcp_... token and ensures the user is an active FACULTY account.
 */
async function authenticateMcpRequest(req) {
  let rawToken = '';
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    rawToken = authHeader.slice('Bearer '.length).trim();
  } else if (typeof req.query?.token === 'string' && req.query.token.trim()) {
    rawToken = req.query.token.trim();
  }

  if (!rawToken) {
    return {
      error: {
        status: 401,
        message: 'Missing MCP token. Pass Authorization: Bearer sk_mcp_... or ?token=sk_mcp_...',
      },
    };
  }

  if (!rawToken.startsWith('sk_mcp_')) {
    return {
      error: {
        status: 401,
        message: 'Invalid MCP token format.',
      },
    };
  }

  const tokenHash = McpToken.hashToken(rawToken);
  const tokenDoc = await McpToken.findOne({ tokenHash, isRevoked: false });
  if (!tokenDoc) {
    return {
      error: {
        status: 401,
        message: 'MCP token is invalid or has been revoked.',
      },
    };
  }

  const user = await User.findById(tokenDoc.userId);
  if (!user || !user.isActive) {
    return {
      error: {
        status: 401,
        message: 'Associated faculty account not found or deactivated.',
      },
    };
  }

  if (user.role !== 'FACULTY') {
    return {
      error: {
        status: 403,
        message: 'Access denied. This MCP endpoint is restricted to Faculty accounts only.',
      },
    };
  }

  if (!user.mcpEnabled) {
    return {
      error: {
        status: 403,
        message: 'MCP access has been disabled for this faculty account by the administrator.',
      },
    };
  }

  // Record usage timestamp without blocking response
  McpToken.updateOne({ _id: tokenDoc._id }, { $set: { lastUsedAt: new Date() } }).catch(() => {});

  return { user };
}

/**
 * Stateless Streamable HTTP handler for POST /mcp
 */
export async function handleFacultyMcpRequest(req, res) {
  try {
    logger.info(
      `[MCP] Incoming ${req.method} ${req.originalUrl?.split('?')[0] || '/mcp'} | hasAuthHeader=${Boolean(req.headers.authorization)} | hasQueryToken=${Boolean(req.query?.token)} | bodyMethod=${req.body?.method || 'none'}`
    );

    const { user, error } = await authenticateMcpRequest(req);
    if (error) {
      logger.warn(`[MCP] Auth failed (${error.status}): ${error.message}`);
      return res.status(error.status).json({
        jsonrpc: '2.0',
        error: {
          code: -32001,
          message: error.message,
        },
        id: null,
      });
    }

    const server = createFacultyMcpServer(user);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined, // stateless mode
      enableJsonResponse: true,
    });

    res.on('close', () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });

    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    logger.error(`[MCP] Error handling request: ${err.message}`, err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: 'Internal MCP server error',
        },
        id: null,
      });
    }
  }
}

export function handleUnsupportedMcpMethod(_req, res) {
  res.status(405).json({
    jsonrpc: '2.0',
    error: {
      code: -32000,
      message: 'Method not allowed. Use POST /mcp with Streamable HTTP transport.',
    },
    id: null,
  });
}

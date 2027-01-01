import { Router } from 'express';
import crypto from 'crypto';
import { User } from '../models/User.js';
import { McpToken } from '../models/McpToken.js';
import { logger } from '../utils/logger.js';

const router = Router();

// Short-lived in-memory authorization codes (5 min TTL)
const authCodes = new Map();

function cleanupExpiredCodes() {
  const now = Date.now();
  for (const [code, data] of authCodes.entries()) {
    if (data.expiresAt < now) authCodes.delete(code);
  }
}

function getBaseUrl(req) {
  const proto = req.headers['x-forwarded-proto']?.split(',')[0]?.trim() || req.protocol || 'http';
  const host = req.headers['x-forwarded-host']?.split(',')[0]?.trim() || req.get('host');
  return `${proto}://${host}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderAuthorizePage({
  clientId,
  redirectUri,
  state,
  codeChallenge,
  codeChallengeMethod,
  scope,
  error,
}) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Authorize AI Assistant | CodeAssess Faculty</title>
  <style>
    * { box-sizing: border-box; font-family: Inter, system-ui, -apple-system, sans-serif; }
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #0f172a; color: #f8fafc; padding: 16px; }
    .card { width: 100%; max-width: 420px; background: #1e293b; border: 1px solid #334155; border-radius: 20px; padding: 32px; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5); }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; background: rgba(79,107,247,0.18); color: #93c5fd; border: 1px solid rgba(79,107,247,0.4); margin-bottom: 14px; }
    h1 { margin: 0 0 8px; font-size: 22px; font-weight: 800; }
    p { margin: 0 0 20px; font-size: 13px; color: #94a3b8; line-height: 1.5; }
    label { display: block; font-size: 12px; font-weight: 600; color: #cbd5e1; margin-bottom: 6px; }
    input { width: 100%; padding: 11px 13px; border-radius: 10px; border: 1px solid #475569; background: #0f172a; color: #f8fafc; font-size: 14px; margin-bottom: 14px; outline: none; }
    input:focus { border-color: #4f6bf7; box-shadow: 0 0 0 3px rgba(79,107,247,0.25); }
    button { width: 100%; padding: 12px; border: none; border-radius: 10px; background: #4f6bf7; color: #fff; font-size: 14px; font-weight: 700; cursor: pointer; }
    button:hover { background: #3b56e0; }
    .error { background: rgba(239,68,68,0.15); border: 1px solid rgba(239,68,68,0.4); color: #fca5a5; padding: 10px 12px; border-radius: 10px; font-size: 12px; margin-bottom: 16px; }
    .note { margin-top: 16px; font-size: 11px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">FACULTY MCP AUTHORIZATION</span>
    <h1>Connect AI Assistant</h1>
    <p>Sign in with your <strong>CodeAssess Faculty</strong> account to allow this AI client to create <strong>DRAFT</strong> exams, coding questions, and MCQs in your account.</p>
    ${error ? `<div class="error">${escapeHtml(error)}</div>` : ''}
    <form method="POST" action="/oauth/authorize">
      <input type="hidden" name="client_id" value="${escapeHtml(clientId)}" />
      <input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}" />
      <input type="hidden" name="state" value="${escapeHtml(state)}" />
      <input type="hidden" name="code_challenge" value="${escapeHtml(codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="${escapeHtml(codeChallengeMethod)}" />
      <input type="hidden" name="scope" value="${escapeHtml(scope)}" />
      <label for="identifier">Faculty Email or Faculty ID</label>
      <input id="identifier" name="identifier" type="text" required autocomplete="username" placeholder="faculty@college.edu or FAC001" />
      <label for="password">Password</label>
      <input id="password" name="password" type="password" required autocomplete="current-password" placeholder="Enter your password" />
      <button type="submit">Sign In &amp; Authorize</button>
    </form>
    <p class="note">Only FACULTY accounts can authorize. You can revoke access anytime in Settings.</p>
  </div>
</body>
</html>`;
}

// RFC 9728: OAuth Protected Resource Metadata
const protectedResourceMetadata = (req, res) => {
  const baseUrl = getBaseUrl(req);
  res.json({
    resource: `${baseUrl}/mcp`,
    authorization_servers: [baseUrl],
    bearer_methods_supported: ['header'],
    scopes_supported: ['mcp'],
  });
};

// RFC 8414: OAuth Authorization Server Metadata
const authorizationServerMetadata = (req, res) => {
  const baseUrl = getBaseUrl(req);
  res.json({
    issuer: baseUrl,
    authorization_endpoint: `${baseUrl}/oauth/authorize`,
    token_endpoint: `${baseUrl}/oauth/token`,
    registration_endpoint: `${baseUrl}/oauth/register`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none', 'client_secret_post'],
    scopes_supported: ['mcp'],
  });
};

router.get('/.well-known/oauth-protected-resource', protectedResourceMetadata);
router.get('/.well-known/oauth-protected-resource/mcp', protectedResourceMetadata);
router.get('/.well-known/oauth-authorization-server', authorizationServerMetadata);
router.get('/.well-known/oauth-authorization-server/mcp', authorizationServerMetadata);
router.get('/mcp/.well-known/oauth-authorization-server', authorizationServerMetadata);

// RFC 7591: Dynamic Client Registration
router.post('/oauth/register', (req, res) => {
  const clientId = `mcp_client_${crypto.randomBytes(12).toString('hex')}`;
  const redirectUris = Array.isArray(req.body?.redirect_uris) ? req.body.redirect_uris : [];
  res.status(201).json({
    client_id: clientId,
    client_name: req.body?.client_name || 'AI MCP Client',
    redirect_uris: redirectUris,
    grant_types: ['authorization_code'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
  });
});

// GET /oauth/authorize — Show Faculty sign-in screen
router.get('/oauth/authorize', (req, res) => {
  const {
    client_id: clientId = '',
    redirect_uri: redirectUri = '',
    state = '',
    code_challenge: codeChallenge = '',
    code_challenge_method: codeChallengeMethod = 'S256',
    scope = 'mcp',
  } = req.query;

  if (!redirectUri) {
    return res.status(400).send('Missing redirect_uri parameter.');
  }

  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; form-action *;");
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(
    renderAuthorizePage({
      clientId,
      redirectUri,
      state,
      codeChallenge,
      codeChallengeMethod,
      scope,
    })
  );
});

// POST /oauth/authorize — Validate Faculty credentials & issue auth code
router.post('/oauth/authorize', async (req, res) => {
  cleanupExpiredCodes();

  const {
    client_id: clientId = '',
    redirect_uri: redirectUri = '',
    state = '',
    code_challenge: codeChallenge = '',
    code_challenge_method: codeChallengeMethod = 'S256',
    scope = 'mcp',
    identifier = '',
    password = '',
  } = req.body || {};

  if (!redirectUri) {
    return res.status(400).send('Missing redirect_uri.');
  }

  const trimmedId = String(identifier).trim();
  if (!trimmedId || !password) {
    return res.status(400).send(
      renderAuthorizePage({
        clientId,
        redirectUri,
        state,
        codeChallenge,
        codeChallengeMethod,
        scope,
        error: 'Please enter both your Faculty ID / Email and password.',
      })
    );
  }

  try {
    const lowerId = trimmedId.toLowerCase();
    const user = await User.findOne({
      $or: [{ email: lowerId }, { facultyId: trimmedId }],
    });

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).send(
        renderAuthorizePage({
          clientId,
          redirectUri,
          state,
          codeChallenge,
          codeChallengeMethod,
          scope,
          error: 'Invalid Faculty Email/ID or password.',
        })
      );
    }

    if (!user.isActive) {
      return res.status(403).send(
        renderAuthorizePage({
          clientId,
          redirectUri,
          state,
          codeChallenge,
          codeChallengeMethod,
          scope,
          error: 'Your account has been deactivated.',
        })
      );
    }

    if (user.role !== 'FACULTY') {
      return res.status(403).send(
        renderAuthorizePage({
          clientId,
          redirectUri,
          state,
          codeChallenge,
          codeChallengeMethod,
          scope,
          error: 'Access denied. Only FACULTY accounts can authorize this MCP server.',
        })
      );
    }

    if (!user.mcpEnabled) {
      return res.status(403).send(
        renderAuthorizePage({
          clientId,
          redirectUri,
          state,
          codeChallenge,
          codeChallengeMethod,
          scope,
          error: 'MCP access is not enabled for your account. Please ask your administrator to enable it in Admin Settings.',
        })
      );
    }

    const code = crypto.randomBytes(24).toString('hex');
    authCodes.set(code, {
      userId: String(user._id),
      clientId,
      redirectUri,
      codeChallenge,
      codeChallengeMethod,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    const redirectUrl = new URL(redirectUri);
    redirectUrl.searchParams.set('code', code);
    if (state) redirectUrl.searchParams.set('state', state);

    logger.info(`[MCP OAuth] Authorized faculty user ${user.email || user.facultyId}`);
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; form-action *;");
    return res.redirect(302, redirectUrl.toString());
  } catch (err) {
    logger.error(`[MCP OAuth] Authorize error: ${err.message}`, err);
    return res.status(500).send(
      renderAuthorizePage({
        clientId,
        redirectUri,
        state,
        codeChallenge,
        codeChallengeMethod,
        scope,
        error: 'Internal error during authorization. Please try again.',
      })
    );
  }
});

// POST /oauth/token — Exchange auth code (+ PKCE) for a revocable McpToken
router.post('/oauth/token', async (req, res) => {
  cleanupExpiredCodes();

  const { code, code_verifier: codeVerifier, redirect_uri: redirectUri } = req.body || {};

  if (!code || !authCodes.has(code)) {
    return res.status(400).json({
      error: 'invalid_grant',
      error_description: 'Authorization code is missing, invalid, or expired.',
    });
  }

  const entry = authCodes.get(code);
  authCodes.delete(code);

  if (entry.redirectUri && redirectUri && entry.redirectUri !== redirectUri) {
    return res.status(400).json({
      error: 'invalid_grant',
      error_description: 'redirect_uri mismatch.',
    });
  }

  // Verify PKCE S256 if a code_challenge was supplied
  if (entry.codeChallenge) {
    if (!codeVerifier) {
      return res.status(400).json({
        error: 'invalid_grant',
        error_description: 'Missing code_verifier.',
      });
    }
    const expected = crypto
      .createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');
    if (expected !== entry.codeChallenge) {
      return res.status(400).json({
        error: 'invalid_grant',
        error_description: 'Invalid PKCE code_verifier.',
      });
    }
  }

  try {
    const { rawToken, tokenHash, tokenPrefix } = McpToken.generateToken();
    await McpToken.create({
      userId: entry.userId,
      label: 'OAuth Client (ChatGPT / Claude)',
      tokenHash,
      tokenPrefix,
    });

    return res.status(200).json({
      access_token: rawToken,
      token_type: 'Bearer',
      scope: 'mcp',
    });
  } catch (err) {
    logger.error(`[MCP OAuth] Token issuance failed: ${err.message}`, err);
    return res.status(500).json({
      error: 'server_error',
      error_description: 'Failed to issue access token.',
    });
  }
});

export default router;

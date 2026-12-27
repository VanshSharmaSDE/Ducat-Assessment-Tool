import mongoose from 'mongoose';
import crypto from 'crypto';

const mcpTokenSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    label: {
      type: String,
      trim: true,
      default: 'Claude / ChatGPT Connection',
      maxlength: 80,
    },
    tokenPrefix: {
      type: String,
      required: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    lastUsedAt: {
      type: Date,
      default: null,
    },
    isRevoked: {
      type: Boolean,
      default: false,
      index: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

mcpTokenSchema.statics.hashToken = function (rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
};

mcpTokenSchema.statics.generateToken = function () {
  const randomPart = crypto.randomBytes(24).toString('hex');
  const rawToken = `sk_mcp_${randomPart}`;
  const tokenHash = this.hashToken(rawToken);
  const tokenPrefix = `${rawToken.slice(0, 12)}...${rawToken.slice(-4)}`;
  return { rawToken, tokenHash, tokenPrefix };
};

export const McpToken = mongoose.model('McpToken', mcpTokenSchema);
export default McpToken;

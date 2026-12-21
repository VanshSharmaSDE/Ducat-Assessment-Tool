# Category 02 — Backend `config/index.js` & `config/db.js` (Code-by-Code)

---

## 1. `backend/src/config/index.js` (61 lines) — `[CRITICAL]`

Centralizes **every** environment variable in one object so the rest of the codebase never calls `process.env.SOMETHING` blindly.

```js
import dotenv from 'dotenv';
dotenv.config();

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',

  mongo: {
    uri: process.env.MONGO_URI || 'mongodb://localhost:27017/coding_assessment',
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'super_secret_jwt_access_token_key_change_in_production_2026',
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'super_secret_jwt_refresh_token_key_change_in_production_2026',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },

  execution: {
    images: {
      java: process.env.JAVA_IMAGE || 'codeassess-java',
      python: process.env.PYTHON_IMAGE || 'codeassess-python',
      javascript: process.env.JS_IMAGE || 'codeassess-js',
      c: process.env.C_IMAGE || 'codeassess-c',
      cpp: process.env.CPP_IMAGE || 'codeassess-cpp',
      sql: process.env.SQL_IMAGE || 'codeassess-sql',
    },
    containersPerLanguage: {
      java: parseInt(process.env.JAVA_CONTAINERS || '1', 10),
      python: parseInt(process.env.PYTHON_CONTAINERS || '1', 10),
      javascript: parseInt(process.env.JS_CONTAINERS || '1', 10),
      c: parseInt(process.env.C_CONTAINERS || '1', 10),
      cpp: parseInt(process.env.CPP_CONTAINERS || '1', 10),
      sql: parseInt(process.env.SQL_CONTAINERS || '1', 10),
    },
    jobsPerContainer: parseInt(process.env.JOBS_PER_CONTAINER || '4', 10),
    containerMemory: process.env.CONTAINER_MEMORY || '1g',
    containerCpus: process.env.CONTAINER_CPUS || '2.0',
    compileTimeoutSec: parseInt(process.env.COMPILE_TIMEOUT_SEC || '20', 10),
    maxMemory: process.env.DOCKER_MAX_MEMORY || '256m',
    maxCpus: process.env.DOCKER_MAX_CPUS || '1.0',
    pidsLimit: parseInt(process.env.DOCKER_PIDS_LIMIT || '512', 10),
    maxSourceCodeBytes: parseInt(process.env.MAX_SOURCE_CODE_SIZE_BYTES || '65536', 10), // 64 KB
    maxOutputSizeBytes: parseInt(process.env.MAX_OUTPUT_SIZE_BYTES || '1048576', 10), // 1 MB
  },

  smtp: {
    host: process.env.SMTP_HOST || 'smtp.mailtrap.io',
    port: parseInt(process.env.SMTP_PORT || '2525', 10),
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '',
    fromEmail: process.env.FROM_EMAIL || 'no-reply@assessment.com',
  },
};
```

### Important Notes for Freshers
- **`dotenv.config()`** reads `backend/.env` and populates `process.env`. Always call it before reading `process.env`.
- **`parseInt(..., 10)`**: Environment variables are **always strings**! Without `parseInt`, `'5000'` or `'4'` would behave like strings instead of numbers.
- **Security Tip:** Always override `JWT_SECRET` and `JWT_REFRESH_SECRET` in production `backend/.env` — never rely on the default fallback strings!
- **Scaling Tip:** Want to handle 100 simultaneous Python submissions? Increase `PYTHON_CONTAINERS` (e.g. `4`) and `JOBS_PER_CONTAINER` (e.g. `4`) → `16` concurrent executions at once.

---

## 2. `backend/src/config/db.js` (51 lines) — `[CRITICAL]`

Connects Mongoose to MongoDB with connection pooling and **self-healing index repair**.

```js
let isConnected = false;

export async function connectDB() {
  if (isConnected) return;

  try {
    const conn = await mongoose.connect(config.mongo.uri, {
      serverSelectionTimeoutMS: 5000,
      autoIndex: true,
      maxPoolSize: 100,
    });

    isConnected = true;
    logger.info(`MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);

    // Verify and ensure sparse indexes on users collection for optional unique fields
    try {
      const usersColl = conn.connection.collection('users');
      const indexes = await usersColl.indexes();
      const sparseFields = ['email_1', 'studentId_1', 'facultyId_1', 'adminId_1'];
      for (const idx of indexes) {
        if (sparseFields.includes(idx.name) && !idx.sparse) {
          logger.warn(`Dropping non-sparse index ${idx.name} on users collection...`);
          await usersColl.dropIndex(idx.name);
          logger.info(`Dropped non-sparse index ${idx.name}.`);
        }
      }
    } catch (idxErr) {
      logger.warn(`Index check note: ${idxErr.message}`);
    }
  } catch (error) {
    logger.error(`MongoDB Connection Error: ${error.message}`);
    throw error;
  }
}

mongoose.connection.on('disconnected', () => {
  logger.warn('MongoDB disconnected');
  isConnected = false;
});

mongoose.connection.on('error', (err) => {
  logger.error(`MongoDB connection error event: ${err.message}`);
});
```

### Why Every Option Matters
- **`serverSelectionTimeoutMS: 5000`**: Fails fast after 5 seconds if MongoDB isn't running, instead of hanging for 30s.
- **`maxPoolSize: 100`**: Allows up to 100 concurrent DB operations during heavy exam submissions.
- **Self-Healing Sparse Index Loop (Lines 23–36)**:
  - In MongoDB, a normal `unique` index rejects **two** documents that both have `email: null` / missing.
  - A **`sparse: true` unique** index allows multiple documents where the field is missing, while still forbidding duplicate real emails!
  - If an older database had a non-sparse `email_1` index, this loop automatically drops it so Mongoose creates the proper sparse one.
  - *What if removed?* Creating two students without emails throws `E11000 duplicate key error` on legacy DBs!

import mongoose from 'mongoose';

export async function getDatabaseOverview() {
  const conn = mongoose.connection;
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  const status = states[conn.readyState] || 'unknown';

  if (conn.readyState !== 1 || !conn.db) {
    return {
      status,
      databaseName: conn.name || 'unknown',
      collections: [],
      stats: null,
      connections: null,
    };
  }

  const db = conn.db;
  const dbStats = await db.stats();

  let connections = null;
  try {
    const serverStatus = await db.admin().serverStatus();
    connections = serverStatus?.connections || null;
  } catch {
    connections = null;
  }

  const rawCollections = await db.listCollections().toArray();
  const collections = await Promise.all(
    rawCollections
      .filter((c) => !c.name.startsWith('system.'))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(async (col) => {
        try {
          const collection = db.collection(col.name);
          const [count, indexes] = await Promise.all([
            collection.estimatedDocumentCount(),
            collection.indexes().catch(() => []),
          ]);
          return {
            name: col.name,
            type: col.type || 'collection',
            documentCount: count,
            indexCount: indexes.length,
            indexes: indexes.map((idx) => ({
              name: idx.name,
              key: idx.key,
              unique: Boolean(idx.unique),
            })),
          };
        } catch {
          return {
            name: col.name,
            type: col.type || 'collection',
            documentCount: 0,
            indexCount: 0,
            indexes: [],
          };
        }
      })
  );

  return {
    status,
    databaseName: db.databaseName,
    stats: {
      collectionsCount: dbStats.collections || collections.length,
      objects: dbStats.objects || 0,
      dataSizeBytes: dbStats.dataSize || 0,
      storageSizeBytes: dbStats.storageSize || 0,
      indexSizeBytes: dbStats.indexSize || 0,
      avgObjSizeBytes: Math.round(dbStats.avgObjSize || 0),
    },
    connections: connections
      ? {
          current: connections.current,
          available: connections.available,
          totalCreated: connections.totalCreated,
        }
      : null,
    collections,
  };
}

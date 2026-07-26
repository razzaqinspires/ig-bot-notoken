import { db } from '../database/jsonDb.js';

class QueueService {
  async addFreeQueue(userId) {
    const ticketId = `#BATCH-${1000 + db.data.queues.free.length + 1}`;
    db.data.queues.free.push({ userId, ticketId, createdAt: new Date().toISOString() });
    await db.save();
    return { ticketId, position: db.data.queues.free.length };
  }

  async addVipQueue(userId, packageType) {
    db.data.queues.vip.push({ userId, packageType, createdAt: new Date().toISOString() });
    await db.save();
    return db.data.queues.vip.length;
  }
}

export const queueService = new QueueService();

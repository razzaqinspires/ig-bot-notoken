import fs from 'fs/promises';
import { existsSync } from 'fs';
import { CONFIG } from '../config/index.js';
import { logger } from '../utils/logger.js';

class JsonDatabase {
  constructor() {
    this.data = {
      users: {},
      processedMessages: [],
      queues: { free: [], vip: [] },
      stats: { dmSentToday: 0, dmSentThisHour: 0, lastResetHour: Date.now(), lastResetDay: Date.now() }
    };
  }

  async init() {
    if (existsSync(CONFIG.DB_PATH)) {
      try {
        const raw = await fs.readFile(CONFIG.DB_PATH, 'utf-8');
        this.data = JSON.parse(raw);
        logger.info('Database JSON berhasil dimuat dari penyimpanan lokal.');
      } catch (err) {
        logger.error('Gagal membaca database.json, menggunakan struktur baru.', err);
        await this.save();
      }
    } else {
      await this.save();
      logger.info('Database JSON baru berhasil dibuat.');
    }
  }

  async save() {
    try {
      await fs.writeFile(CONFIG.DB_PATH, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      logger.error('Gagal menyimpan database JSON:', err);
    }
  }

  isMessageProcessed(messageId) {
    return this.data.processedMessages.includes(messageId);
  }

  async markMessageProcessed(messageId) {
    this.data.processedMessages.push(messageId);
    // Batasi histori pesan terakhir hingga 2000 entry agar file tidak membesar berlebihan
    if (this.data.processedMessages.length > 2000) {
      this.data.processedMessages.shift();
    }
    await this.save();
  }

  async updateUserState(userId, stateData) {
    this.data.users[userId] = {
      ...(this.data.users[userId] || {}),
      ...stateData,
      updatedAt: new Date().toISOString()
    };
    await this.save();
  }

  getUserState(userId) {
    return this.data.users[userId] || null;
  }
}

export const db = new JsonDatabase();

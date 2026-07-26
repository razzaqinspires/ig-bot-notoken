import { IgApiClient } from 'instagram-private-api';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import { CONFIG } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { db } from '../database/jsonDb.js';

class InstagramService {
  constructor() {
    this.ig = new IgApiClient();
    this.isCoolingDown = false;
  }

  async initialize() {
    // Kunci deterministik berdasarkan username agar ID perangkat konsisten
    this.ig.state.generateDevice(CONFIG.USERNAME);

    if (existsSync(CONFIG.SESSION_PATH)) {
      try {
        logger.info('Memuat sesi login permanen dari session.json...');
        const sessionData = JSON.parse(await fs.readFile(CONFIG.SESSION_PATH, 'utf-8'));
        await this.ig.state.deserializeCookieJar(sessionData);
        
        // Verifikasi validitas sesi
        const account = await this.ig.account.currentUser();
        logger.success(`Sesi Aktif! Login sebagai: @${account.username}`);
        return;
      } catch (err) {
        logger.warn('Sesi kadaluarsa atau tidak valid. Melakukan re-login...');
      }
    }

    await this.loginWithCredentials();
  }

  async loginWithCredentials() {
    try {
      logger.info(`Melakukan autentikasi untuk @${CONFIG.USERNAME}...`);
      await this.ig.account.login(CONFIG.USERNAME, CONFIG.PASSWORD);
      
      const cookies = await this.ig.state.serializeCookieJar();
      await fs.writeFile(CONFIG.SESSION_PATH, JSON.stringify(cookies, null, 2), 'utf-8');
      logger.success('Sesi login baru berhasil dibuat dan disimpan permanen!');
    } catch (err) {
      logger.error('Gagal Login. Periksa kredensial atau Verifikasi 2FA/Challenge:', err.message);
      throw err;
    }
  }

  checkRateLimits() {
    const now = Date.now();
    const stats = db.data.stats;

    // Reset Counter Jam
    if (now - stats.lastResetHour > 3600000) {
      stats.dmSentThisHour = 0;
      stats.lastResetHour = now;
    }

    // Reset Counter Hari
    if (now - stats.lastResetDay > 86400000) {
      stats.dmSentToday = 0;
      stats.lastResetDay = now;
    }

    if (stats.dmSentThisHour >= CONFIG.MAX_DM_PER_HOUR) {
      logger.warn(`Rate Limit Tercapai! Maksimal ${CONFIG.MAX_DM_PER_HOUR} DM/jam.`);
      return false;
    }

    if (stats.dmSentToday >= CONFIG.MAX_DM_PER_DAY) {
      logger.warn(`Rate Limit Harian Tercapai! Maksimal ${CONFIG.MAX_DM_PER_DAY} DM/hari.`);
      return false;
    }

    return true;
  }

  async sendDirectMessage(threadId, text) {
    if (this.isCoolingDown) {
      logger.warn('Sistem dalam mode pendinginan anti-ban. Mengabaikan pengiriman.');
      return false;
    }

    if (!this.checkRateLimits()) return false;

    try {
      const thread = this.ig.entity.directThread(threadId);
      await thread.broadcastText(text);

      // Increment stats
      db.data.stats.dmSentThisHour += 1;
      db.data.stats.dmSentToday += 1;
      await db.save();

      logger.success(`DM Terkirim ke Thread ID: ${threadId}`);
      return true;
    } catch (err) {
      logger.error('Error saat mengirim DM:', err.message);

      // Handle deteksi keamanan Instagram
      if (err.message.includes('spam') || err.message.includes('checkpoint') || err.message.includes('feedback_required')) {
        logger.error('🚨 ALERT: Terdeteksi batasan dari Instagram! Memulai Mode Cooling Down 1 Jam.');
        this.triggerCoolDown(3600000); // Istirahat 1 jam
      }
      return false;
    }
  }

  triggerCoolDown(durationMs) {
    this.isCoolingDown = true;
    setTimeout(() => {
      this.isCoolingDown = false;
      logger.info('Mode Cooling Down selesai. Bot siap beroperasi kembali.');
    }, durationMs);
  }
}

export const instagramService = new InstagramService();

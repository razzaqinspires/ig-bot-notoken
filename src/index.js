import { db } from './database/jsonDb.js';
import { instagramService } from './services/instagram.js';
import { handleIncomingMessages } from './handlers/message.js';
import { logger } from './utils/logger.js';
import { CONFIG } from './config/index.js';
import { sleep } from './utils/delay.js';

async function bootstrap() {
  console.clear();
  logger.info('==================================================');
  logger.info('   OMEGA IG GROWTH ENGINE v2.0 (ENTERPRISE)      ');
  logger.info('==================================================');

  // 1. Inisialisasi Database
  await db.init();

  // 2. Inisialisasi Sesi Instagram
  await instagramService.initialize();

  logger.success('Engine siap! Menjalankan Polling Worker Inbox...');

  // 3. Worker Polling Loop
  while (true) {
    await handleIncomingMessages();
    await sleep(CONFIG.CHECK_INTERVAL);
  }
}

// Graceful Shutdown Management
process.on('SIGINT', async () => {
  logger.info('Menutup aplikasi... Menyimpan state database.');
  await db.save();
  process.exit(0);
});

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection:', reason);
});

bootstrap();

import { instagramService } from '../services/instagram.js';
import { queueService } from '../services/queue.js';
import { db } from '../database/jsonDb.js';
import { humanDelay } from '../utils/delay.js';
import { logger } from '../utils/logger.js';

export async function handleIncomingMessages() {
  try {
    const inbox = instagramService.ig.feed.directInbox();
    const threads = await inbox.items();

    for (const thread of threads) {
      const lastMessage = thread.items[0];
      if (!lastMessage || !lastMessage.text) continue;

      // Filter pesan dari akun sendiri
      if (lastMessage.user_id.toString() === instagramService.ig.state.cookieUserId) continue;

      const messageId = lastMessage.item_id;
      if (db.isMessageProcessed(messageId)) continue;

      const userText = lastMessage.text.trim().toUpperCase();
      const senderId = lastMessage.user_id.toString();

      let replyText = null;

      if (userText.includes('MAU')) {
        replyText = `Halo! 👋 Selamat, kamu berhasil mengklaim 1 KUPON PROMOSI ORGANIK hari ini.\n\nPilih jalur promosi kamu:\n👉 Balas "NEXT" untuk Jalur PROMOSI GRATIS (Antrian Organik).\n👉 Balas "1" untuk PAKET EXPRESS VIP (Tanpa Antre).`;
        await db.updateUserState(senderId, { step: 'AWAITING_PATH' });
      } 
      else if (userText === 'NEXT') {
        replyText = `Siap! Berikut langkah aktivasi Slot Gratis kamu:\n\n1. Follow @razzaqinspires\n2. Upload Template Story kami ke IG Story-mu, tag @razzaqinspires & 2 temanmu.\n3. Balas "DONE" jika Story sudah di-upload.`;
        await db.updateUserState(senderId, { step: 'AWAITING_PROOF' });
      } 
      else if (userText === 'DONE') {
        const queueData = await queueService.addFreeQueue(senderId);
        replyText = `Verifikasi Diterima! 🟢\n\nAkun kamu resmi masuk ke DAFTAR ANTRIAN PROMOSI.\n🎟️ ID Antrian: ${queueData.ticketId}\n📊 Posisi Antrian: Ke-${queueData.position}\n\nIngin loncat antrian tanpa menunggu? Ketik "1" untuk upgrade ke VIP! 🚀`;
        await db.updateUserState(senderId, { step: 'QUEUED_FREE', ticketId: queueData.ticketId });
      } 
      else if (userText === '1') {
        replyText = `🚀 PAKET EXPRESS GROWTH (JALUR VIP)\n\n1. PAKET STARTER (Rp30.000) - Promosi 2 Batch\n2. PAKET PRO VIP (Rp75.000) - Promosi 5 Batch + Story Mentions\n\nBalas "BAYAR 30" atau "BAYAR 75" untuk instruksi pembayaran.`;
        await db.updateUserState(senderId, { step: 'AWAITING_PAYMENT_SELECTION' });
      } 
      else if (userText.includes('BAYAR')) {
        const pkg = userText.includes('75') ? 'PRO VIP (Rp75.000)' : 'STARTER (Rp30.000)';
        await queueService.addVipQueue(senderId, pkg);
        replyText = `Pilihan tepat! Kamu memilih ${pkg}.\n\nSilakan transfer ke:\n🏦 BCA / QRIS: 123-456-7890 (a.n. Razzaq)\n\nSetelah transfer, KIRIMKAN FOTO BUKTI TRANSFER di DM ini. Sistem kami akan langsung memprosesnya! 💳`;
        await db.updateUserState(senderId, { step: 'AWAITING_PAYMENT_PROOF', selectedPackage: pkg });
      }

      if (replyText) {
        logger.info(`Memproses pesan dari ID ${senderId}: "${userText}"`);
        
        // Simulasi ketikan & delay manusia
        await humanDelay(10000, 22000);

        const sent = await instagramService.sendDirectMessage(thread.thread_id, replyText);
        if (sent) {
          await db.markMessageProcessed(messageId);
        }
      }
    }
  } catch (err) {
    logger.error('Error pada inbox processing loop:', err.message);
  }
}

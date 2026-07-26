import { IgApiClient } from 'instagram-private-api';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

const ig = new IgApiClient();
const SESSION_FILE = './session.json';

// Utility Delay
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const randomDelay = (min = 10000, max = 25000) =>
  sleep(Math.floor(Math.random() * (max - min + 1)) + min);

// State untuk mencatat DM yang sudah dibalas agar tidak spamming/looping
const processedMessages = new Set();

/**
 * 1. Otentikasi & Pengelolaan Sesi Login (Session Storage)
 */
async function loginInstagram() {
  ig.state.generateDevice(process.env.IG_USERNAME);

  // Jika file session ada, gunakan session lama agar tidak memicu 2FA/Challenge
  if (fs.existsSync(SESSION_FILE)) {
    console.log('🔄 Memuat sesi login tersimpan...');
    const sessionData = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf-8'));
    await ig.state.deserializeCookieJar(sessionData);
    console.log('✅ Berhasil masuk menggunakan sesi lama!');
    return;
  }

  // Jika belum ada, lakukan login baru dengan Username & Password
  console.log('🔐 Melakukan login baru ke Instagram...');
  await ig.account.login(process.env.IG_USERNAME, process.env.IG_PASSWORD);

  // Simpan cookie ke file local
  const cookies = await ig.state.serializeCookieJar();
  fs.writeFileSync(SESSION_FILE, JSON.stringify(cookies));
  console.log('💾 Sesi login berhasil disimpan ke session.json!');
}

/**
 * 2. Logika Pemrosesan Pesan & Response Auto-DM
 */
function getReplyMessage(text) {
  const userText = text.trim().toUpperCase();

  if (userText.includes('MAU')) {
    return `Halo! 👋 Selamat, kamu berhasil mengklaim 1 KUPON PROMOSI ORGANIK hari ini.\n\nPilih jalur promosi kamu:\n👉 Balas "NEXT" untuk Jalur PROMOSI GRATIS (Antrian Organik).\n👉 Balas "1" untuk PAKET EXPRESS VIP (Tanpa Antre).`;
  }
  if (userText === 'NEXT') {
    return `Siap! Berikut langkah aktivasi Slot Gratis kamu:\n\n1. Follow @razzaqinspires\n2. Upload Template Story kami ke IG Story-mu, tag @razzaqinspires & 2 temanmu.\n3. Balas "DONE" jika Story sudah aktif.`;
  }
  if (userText === 'DONE') {
    return `Verifikasi Berhasil! 🟢\n\nAkun kamu resmi masuk ke DAFTAR ANTRIAN PROMOSI BATCH MENDATANG.\nKetik "1" kapan saja jika ingin upgrade ke Jalur VIP Express tanpa antre!`;
  }
  if (userText === '1') {
    return `🚀 PAKET EXPRESS GROWTH (JALUR VIP)\n\n1. PAKET STARTER (Rp30.000) - Promosi 2 Batch\n2. PAKET PRO VIP (Rp75.000) - Promosi 5 Batch + Story Mentions\n\nBalas "BAYAR 30" atau "BAYAR 75" untuk instruksi pembayaran.`;
  }
  if (userText.includes('BAYAR')) {
    return `Silakan lakukan pembayaran ke:\n\n🏦 BCA / QRIS: 123-456-7890 (a.n. Razzaq)\n\nSetelah transfer, kirimkan BUKTI TRANSFER dalam bentuk foto/screenshot di DM ini. 💳`;
  }

  return null; // Abaikan pesan jika tidak cocok dengan keyword
}

/**
 * 3. Worker Engine (Polling Inbox DM setiap N Detik)
 */
async function startInboxPolling() {
  console.log('🚀 Engine Polling DM aktif...');

  while (true) {
    try {
      // Ambil feed inbox DM terbaru
      const inboxFeed = ig.feed.directInbox();
      const threads = await inboxFeed.items();

      for (const thread of threads) {
        const lastItem = thread.items[0]; // Pesan paling akhir di thread

        // Abaikan jika pesan dikirim oleh akun kita sendiri
        if (lastItem.user_id.toString() === ig.state.cookieUserId) continue;

        // Cek ID pesan agar tidak membalas ulang pesan lama
        const messageId = lastItem.item_id;
        if (processedMessages.has(messageId)) continue;

        const text = lastItem.text;
        if (!text) continue;

        const reply = getReplyMessage(text);

        if (reply) {
          console.log(`📩 DM Masuk dari user ID ${thread.thread_id}: "${text}"`);

          // Terapkan jeda acak manusia (10-25 detik) sebelum membalas
          console.log('⏳ Menunggu jeda acak aman...');
          await randomDelay(10000, 25000);

          // Kirim balasan DM via Private API Thread
          const threadEntity = ig.entity.directThread(thread.thread_id);
          await threadEntity.broadcastText(reply);

          console.log(`✅ Balasan terkirim ke thread: ${thread.thread_id}`);
          processedMessages.add(messageId);
        }
      }
    } catch (error) {
      console.error('⚠️ Terjadi error saat mengecek inbox:', error.message);
    }

    // Interval pengecekan inbox setiap 15 detik
    await sleep(15000);
  }
}

/**
 * Main Execution
 */
async function main() {
  try {
    await loginInstagram();
    await startInboxPolling();
  } catch (err) {
    console.error('❌ Gagal menjalankan bot:', err);
  }
}

main();

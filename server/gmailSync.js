import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import { queryAll, execute, getUserSetting } from './db.js';
import { parseBankEmail } from './parser.js';
import { isUserGoogleConnected, syncUserGmailViaOAuth } from './gmailOAuth.js';

const activeSyncUsers = new Set();
let schedulerTimer = null;

export function isUserSyncRunning(userId) {
  return activeSyncUsers.has(userId);
}

export async function insertParsedTransaction(userId, tx) {
  const now = new Date().toISOString();
  try {
    const info = await execute(
      `INSERT INTO transactions (
        user_id, gmail_message_id, dedupe_hash, account_id, bank_source, type, amount, admin_fee,
        merchant, description, category_id, allocation_group, payment_method, pocket_name,
        occurred_at, raw_email_from, raw_email_subject, raw_email_snippet,
        ai_confidence, is_manual, is_demo, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      ) RETURNING id`,
      [
        userId,
        tx.gmail_message_id,
        tx.dedupe_hash,
        tx.account_id,
        tx.bank_source,
        tx.type,
        tx.amount,
        tx.admin_fee || 0,
        tx.merchant,
        tx.description || '',
        tx.category_id,
        tx.allocation_group,
        tx.payment_method || '',
        tx.pocket_name || '',
        tx.occurred_at,
        tx.raw_email_from || '',
        tx.raw_email_subject || '',
        tx.raw_email_snippet || '',
        tx.ai_confidence ?? 1.0,
        tx.is_manual ?? 0,
        tx.is_demo ?? 0,
        now,
        now,
      ]
    );
    return { inserted: true, id: Number(info.lastInsertRowid) };
  } catch (err) {
    if (String(err.message).includes('UNIQUE') || String(err.code) === '23505') {
      return { inserted: false, duplicate: true };
    }
    throw err;
  }
}

async function logSync(userId, { mode, status, emails_scanned, new_transactions, duplicates_skipped, message, started_at }) {
  await execute(
    `INSERT INTO sync_logs (user_id, mode, status, emails_scanned, new_transactions, duplicates_skipped, message, started_at, finished_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, mode, status, emails_scanned, new_transactions, duplicates_skipped, message, started_at, new Date().toISOString()]
  );
}

function formatImapError(err) {
  const raw = err?.responseText || err?.message || 'Gagal terhubung ke Gmail IMAP.';
  if (/invalid credentials|authentication failed|application-specific password/i.test(raw)) {
    return 'Login Gmail ditolak Google: wajib pakai Google App Password 16 huruf (bukan password login Gmail biasa).';
  }
  return raw;
}

export async function testGmailConnection({ email, appPassword, host = 'imap.gmail.com', port = 993 }) {
  const cleanedPass = String(appPassword || '').replace(/\s+/g, '');
  if (cleanedPass.length !== 16) {
    return { ok: false, message: `App Password Google harus tepat 16 huruf (saat ini ${cleanedPass.length} karakter).` };
  }
  const client = new ImapFlow({
    host,
    port: Number(port) || 993,
    secure: true,
    auth: { user: email.trim(), pass: cleanedPass },
    logger: false,
  });

  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    const totalMessages = client.mailbox?.exists || 0;
    lock.release();
    await client.logout();
    return { ok: true, message: `Berhasil terhubung ke Gmail (${totalMessages.toLocaleString('id-ID')} email di Inbox).` };
  } catch (err) {
    return { ok: false, message: formatImapError(err) };
  }
}

export async function syncGmailForUser(userId, mode = 'gmail_sync') {
  if (activeSyncUsers.has(userId)) {
    return { ok: false, message: 'Sinkronisasi akun kamu sedang berjalan...' };
  }

  if (await isUserGoogleConnected(userId)) {
    activeSyncUsers.add(userId);
    try {
      return await syncUserGmailViaOAuth(userId, insertParsedTransaction, mode === 'auto_cron' ? 'auto_cron' : 'gmail_oauth');
    } finally {
      activeSyncUsers.delete(userId);
    }
  }

  const email = (await getUserSetting(userId, 'gmail_email', '')).trim();
  const appPassword = (await getUserSetting(userId, 'gmail_app_password', '')).replace(/\s+/g, '');
  const host = await getUserSetting(userId, 'gmail_imap_host', 'imap.gmail.com');
  const port = Number(await getUserSetting(userId, 'gmail_imap_port', '993')) || 993;
  const daysBack = Math.max(1, Math.min(365, Number(await getUserSetting(userId, 'sync_days_back', '90')) || 90));

  if (!email || !appPassword) {
    return {
      ok: false,
      needsSetup: true,
      message: 'Gmail belum terhubung. Klik "Sign in with Google" untuk langsung mengaktifkan auto-tracking Gmail.',
    };
  }

  activeSyncUsers.add(userId);
  const startedAt = new Date().toISOString();
  let emailsScanned = 0;
  let newTransactions = 0;
  let duplicatesSkipped = 0;

  const client = new ImapFlow({
    host,
    port,
    secure: true,
    auth: { user: email, pass: appPassword },
    logger: false,
  });

  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    try {
      const sinceDate = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000);
      const searchQueries = [
        { from: 'jago.com', since: sinceDate },
        { from: 'bankmandiri.co.id', since: sinceDate },
        { from: 'bca.co.id', since: sinceDate },
        { from: 'btn.co.id', since: sinceDate },
        { from: 'bri.co.id', since: sinceDate },
        { from: 'bni.co.id', since: sinceDate },
        { from: 'bankbsi.co.id', since: sinceDate },
        { subject: 'Bank Jago', since: sinceDate },
        { subject: 'Livin', since: sinceDate },
        { subject: 'myBCA', since: sinceDate },
        { subject: 'BCA', since: sinceDate },
        { subject: 'BTN', since: sinceDate },
        { subject: 'BRImo', since: sinceDate },
      ];
      const uidSet = new Set();
      for (const query of searchQueries) {
        try {
          const uids = await client.search(query, { uid: true });
          for (const uid of uids || []) uidSet.add(uid);
        } catch {
          // continue
        }
      }
      const allUids = Array.from(uidSet).sort((a, b) => a - b);
      if (allUids.length > 0) {
        for await (const msg of client.fetch(allUids, { uid: true, source: true, envelope: true }, { uid: true })) {
          emailsScanned++;
          try {
            const parsedMail = await simpleParser(msg.source);
            const fromText =
              parsedMail.from?.text ||
              msg.envelope?.from?.map((f) => `${f.name || ''} <${f.address || ''}>`).join(', ') ||
              '';
            const subject = parsedMail.subject || msg.envelope?.subject || '';
            const plainText =
              parsedMail.text ||
              (parsedMail.html ? parsedMail.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') : '');
            const messageId =
              parsedMail.messageId ||
              msg.envelope?.messageId ||
              `imap-${msg.uid}-${new Date(parsedMail.date || Date.now()).getTime()}`;

            const tx = await parseBankEmail(userId, { messageId, from: fromText, subject, text: plainText, date: parsedMail.date || msg.envelope?.date });
            if (tx) {
              const res = await insertParsedTransaction(userId, tx);
              if (res.inserted) newTransactions++;
              else if (res.duplicate) duplicatesSkipped++;
            }
          } catch {
            // skip malformed
          }
        }
      }
    } finally {
      lock.release();
    }

    await client.logout();
    const message =
      newTransactions > 0
        ? `Berhasil memindai ${emailsScanned} email bank dan menambahkan ${newTransactions} transaksi baru.`
        : `Memindai ${emailsScanned} email bank. Semua transaksi sudah up-to-date (${duplicatesSkipped} sudah tercatat).`;

    await logSync(userId, { mode, status: 'success', emails_scanned: emailsScanned, new_transactions: newTransactions, duplicates_skipped: duplicatesSkipped, message, started_at: startedAt });
    return { ok: true, emails_scanned: emailsScanned, new_transactions: newTransactions, duplicates_skipped: duplicatesSkipped, message };
  } catch (err) {
    const message = formatImapError(err);
    await logSync(userId, { mode, status: 'error', emails_scanned: emailsScanned, new_transactions: newTransactions, duplicates_skipped: duplicatesSkipped, message, started_at: startedAt });
    return { ok: false, message };
  } finally {
    activeSyncUsers.delete(userId);
  }
}

export async function runDemoGmailSync(userId) {
  const startedAt = new Date().toISOString();
  const now = new Date();
  const daysAgo = (d, hour = 12, min = 30) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - d);
    dt.setHours(hour, min, 0, 0);
    return dt;
  };
  const thisMonthDay = (dayOfMonth, hour = 9, min = 5) =>
    new Date(now.getFullYear(), now.getMonth(), Math.min(dayOfMonth, now.getDate()), hour, min, 0, 0);

  const sampleEmails = [
    { messageId: 'demo-livin-salary-cur', from: "Livin' by Mandiri <noreply@bankmandiri.co.id>", subject: "Notifikasi Transaksi Livin' by Mandiri - Dana Masuk", text: 'Anda menerima uang masuk sebesar Rp 14.500.000\nDari: PT Teknologi Nusantara (Payroll Gaji Bulanan)', date: thisMonthDay(1, 9, 5), isDemo: true },
    { messageId: 'demo-jago-freelance-1', from: 'Bank Jago <noreply@jago.com>', subject: 'Kamu baru saja menerima uang di Bank Jago!', text: 'Kamu baru saja menerima uang sebesar Rp 3.250.000\nDari: Studio Kreatif Digital (Freelance UI Design)\nKe Kantong: Kantong Utama', date: daysAgo(8, 16, 20), isDemo: true },
    { messageId: 'demo-jago-interest-1', from: 'Bank Jago <noreply@jago.com>', subject: 'Bunga Kantong Nabung Bank Jago', text: 'Uang masuk bunga kantong sebesar Rp 87.500\nDari: Bunga Kantong Nabung Bank Jago', date: daysAgo(14, 7, 0), isDemo: true },
    { messageId: 'demo-jago-today-1', from: 'Bank Jago <noreply@jago.com>', subject: 'Pembayaran QRIS berhasil - Bank Jago', text: 'Transaksi QRIS berhasil!\nMerchant: Kopi Kenangan Grand Indonesia\nTotal Transaksi: Rp 38.000\nDari Kantong: Kantong Jajan', date: daysAgo(0, 9, 15), isDemo: true },
    { messageId: 'demo-livin-today-2', from: "Livin' by Mandiri <noreply@bankmandiri.co.id>", subject: "Pembayaran QRIS Berhasil - Livin' by Mandiri", text: 'Transaksi Anda Berhasil\nMerchant: Restoran Padang Sederhana\nNominal Transaksi: Rp 64.000\nMetode: QRIS', date: daysAgo(0, 12, 42), isDemo: true },
    { messageId: 'demo-jago-today-3', from: 'Bank Jago <noreply@jago.com>', subject: 'Transaksi berhasil - Bank Jago', text: 'Pembayaran berhasil\nMerchant: Gojek GoRide\nNominal: Rp 32.000\nDari Kantong: Kantong Transport', date: daysAgo(0, 18, 10), isDemo: true },
    { messageId: 'demo-jago-yest-1', from: 'Bank Jago <noreply@jago.com>', subject: 'Pembayaran QRIS berhasil - Bank Jago', text: 'Pembayaran QRIS berhasil\nMerchant: Indomaret Point\nTotal Transaksi: Rp 118.500\nDari Kantong: Kantong Harian', date: daysAgo(1, 19, 30), isDemo: true },
    { messageId: 'demo-livin-yest-2', from: "Livin' by Mandiri <noreply@bankmandiri.co.id>", subject: "Transaksi Anda Berhasil - Livin' by Mandiri", text: 'Pembayaran Berhasil\nMerchant: GoFood - Bakmi GM\nTotal Transaksi: Rp 79.000', date: daysAgo(1, 13, 15), isDemo: true },
    { messageId: 'demo-jago-yest-3', from: 'Bank Jago <noreply@jago.com>', subject: 'Pembayaran berhasil - Bank Jago', text: 'Pembayaran QRIS berhasil\nMerchant: Fore Coffee\nNominal: Rp 42.000', date: daysAgo(1, 10, 5), isDemo: true },
    { messageId: 'demo-livin-d2-1', from: "Livin' by Mandiri <noreply@bankmandiri.co.id>", subject: "Pembayaran Berhasil - Livin' by Mandiri", text: 'Pembayaran Berhasil via Virtual Account\nMerchant: PLN Pascabayar Listrik\nTotal Transaksi: Rp 485.000', date: daysAgo(2, 11, 0), isDemo: true },
    { messageId: 'demo-jago-d2-2', from: 'Bank Jago <noreply@jago.com>', subject: 'Transaksi Kartu Debit berhasil - Bank Jago', text: 'Transaksi Kartu Debit Visa berhasil\nMerchant: Netflix Indonesia\nNominal: Rp 186.000', date: daysAgo(2, 20, 45), isDemo: true },
    { messageId: 'demo-jago-d3-1', from: 'Bank Jago <noreply@jago.com>', subject: 'Pembayaran QRIS berhasil - Bank Jago', text: 'Pembayaran QRIS berhasil\nMerchant: Superindo Fresh Market\nTotal Transaksi: Rp 342.000', date: daysAgo(3, 17, 20), isDemo: true },
    { messageId: 'demo-livin-d3-2', from: "Livin' by Mandiri <noreply@bankmandiri.co.id>", subject: "Transfer Berhasil - Livin' by Mandiri", text: 'Transfer Berhasil\nPenerima: Bibit Reksa Dana Pasar Uang\nNominal Transaksi: Rp 2.500.000', date: daysAgo(3, 10, 0), isDemo: true },
    { messageId: 'demo-jago-d4-1', from: 'Bank Jago <noreply@jago.com>', subject: 'Pembayaran berhasil - Bank Jago', text: 'Pembayaran berhasil\nMerchant: Shell SPBU Sudirman\nNominal: Rp 250.000', date: daysAgo(4, 8, 40), isDemo: true },
    { messageId: 'demo-livin-d4-2', from: "Livin' by Mandiri <noreply@bankmandiri.co.id>", subject: "Pembayaran Berhasil - Livin' by Mandiri", text: 'Pembayaran Berhasil\nMerchant: Tokopedia Marketplace\nTotal Transaksi: Rp 429.000', date: daysAgo(4, 21, 15), isDemo: true },
    { messageId: 'demo-jago-d5-1', from: 'Bank Jago <noreply@jago.com>', subject: 'Pembayaran QRIS berhasil - Bank Jago', text: 'Pembayaran QRIS berhasil\nMerchant: Sushi Tei Senayan\nTotal Transaksi: Rp 285.000', date: daysAgo(5, 19, 50), isDemo: true },
    { messageId: 'demo-jago-d6-1', from: 'Bank Jago <noreply@jago.com>', subject: 'Top Up E-Wallet berhasil - Bank Jago', text: 'Top Up berhasil\nTujuan: GoPay 0812xxxx8899\nNominal: Rp 300.000', date: daysAgo(6, 14, 10), isDemo: true },
    { messageId: 'demo-livin-d8-1', from: "Livin' by Mandiri <noreply@bankmandiri.co.id>", subject: "Transfer Berhasil - Livin' by Mandiri", text: 'Transfer Berhasil BI-FAST\nPenerima: Kost Eksklusif Menteng\nNominal Transaksi: Rp 2.200.000', date: daysAgo(8, 10, 30), isDemo: true },
    { messageId: 'demo-livin-d9-1', from: "Livin' by Mandiri <noreply@bankmandiri.co.id>", subject: "Pembayaran Berhasil - Livin' by Mandiri", text: 'Pembayaran Berhasil\nMerchant: Biznet Home Internet\nTotal Transaksi: Rp 375.000', date: daysAgo(9, 11, 25), isDemo: true },
    { messageId: 'demo-jago-d10-1', from: 'Bank Jago <noreply@jago.com>', subject: 'Transaksi Kartu Debit berhasil - Bank Jago', text: 'Transaksi Kartu Debit berhasil\nMerchant: Spotify Premium & Apple.com iCloud\nNominal: Rp 99.000', date: daysAgo(10, 6, 30), isDemo: true },
    { messageId: 'demo-jago-d11-1', from: 'Bank Jago <noreply@jago.com>', subject: 'Pembayaran QRIS berhasil - Bank Jago', text: 'Pembayaran QRIS berhasil\nMerchant: Uniqlo Pondok Indah Mall\nTotal Transaksi: Rp 499.000', date: daysAgo(11, 16, 45), isDemo: true },
    { messageId: 'demo-livin-d13-1', from: "Livin' by Mandiri <noreply@bankmandiri.co.id>", subject: "Pembayaran Berhasil - Livin' by Mandiri", text: 'Pembayaran Berhasil\nMerchant: Stockbit Sekuritas Investasi\nTotal Transaksi: Rp 1.500.000', date: daysAgo(13, 9, 45), isDemo: true },
  ];

  let newTransactions = 0;
  let duplicatesSkipped = 0;
  for (const email of sampleEmails) {
    const parsed = await parseBankEmail(userId, email);
    if (parsed) {
      const res = await insertParsedTransaction(userId, parsed);
      if (res.inserted) newTransactions++;
      else if (res.duplicate) duplicatesSkipped++;
    }
  }

  const message =
    newTransactions > 0
      ? `Simulasi Gmail Agent berhasil! Memindai ${sampleEmails.length} email Bank Jago & Livin' dan mencatat ${newTransactions} transaksi.`
      : `Semua ${sampleEmails.length} email simulasi sudah tercatat.`;

  await logSync(userId, { mode: 'demo_sync', status: 'success', emails_scanned: sampleEmails.length, new_transactions: newTransactions, duplicates_skipped: duplicatesSkipped, message, started_at: startedAt });
  return { ok: true, emails_scanned: sampleEmails.length, new_transactions: newTransactions, duplicates_skipped: duplicatesSkipped, message };
}

export async function syncAllConnectedUsers() {
  const users = await queryAll("SELECT id FROM users WHERE is_demo_user = 0 AND google_refresh_token != ''");
  const results = [];
  for (const u of users) {
    const enabled = (await getUserSetting(u.id, 'auto_sync_enabled', 'true')) === 'true';
    if (!enabled || activeSyncUsers.has(u.id)) continue;
    const r = await syncGmailForUser(u.id, 'auto_cron').catch((e) => ({ ok: false, message: e.message }));
    results.push({ user_id: u.id, ...r });
  }
  return results;
}

export function startAutoSyncScheduler() {
  if (process.env.VERCEL) return; // Vercel uses /api/cron/sync via vercel.json
  if (schedulerTimer) clearInterval(schedulerTimer);
  schedulerTimer = setInterval(() => {
    syncAllConnectedUsers().catch(() => {});
  }, 15 * 60 * 1000);
}

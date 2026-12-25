import crypto from 'node:crypto';
import { queryAll, getUserSetting, getAppConfig } from './db.js';

export function parseRupiahAmount(text) {
  if (!text) return null;
  const cleaned = String(text).replace(/\u00a0/g, ' ');
  const match = cleaned.match(/(?:Rp\.?|IDR)\s*([0-9][0-9.,]*)/i);
  if (!match) return null;

  let raw = match[1].replace(/[.,]+$/, '');
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(raw)) {
    raw = raw.replace(/\./g, '').replace(',', '.');
  } else if (/^\d+(,\d{1,2})$/.test(raw)) {
    raw = raw.replace(',', '.');
  } else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(raw)) {
    raw = raw.replace(/,/g, '');
  } else {
    const parts = raw.split(/[.,]/);
    if (parts.length > 1 && parts[parts.length - 1].length === 2) {
      const dec = parts.pop();
      raw = `${parts.join('')}.${dec}`;
    } else {
      raw = raw.replace(/[.,]/g, '');
    }
  }

  const num = Number.parseFloat(raw);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : null;
}

function extractAmount(text, subject = '') {
  const labeledPatterns = [
    /(?:Total\s+Transaksi|Total\s+Pembayaran|Total\s+Bayar|Total\s+Debit|Total)\s*[:\-]?\s*(?:Rp\.?|IDR)\s*([0-9][0-9.,]*)/i,
    /(?:Nominal\s+Transaksi|Nominal|Jumlah\s+Transaksi|Jumlah\s+Transfer|Jumlah|Amount|Nilai\s+Transaksi)\s*[:\-]?\s*(?:Rp\.?|IDR)\s*([0-9][0-9.,]*)/i,
    /(?:sebesar|senilai)\s*(?:Rp\.?|IDR)\s*([0-9][0-9.,]*)/i,
  ];
  for (const re of labeledPatterns) {
    const m = text.match(re) || subject.match(re);
    if (m) {
      const parsed = parseRupiahAmount(`Rp ${m[1]}`);
      if (parsed) return parsed;
    }
  }
  return parseRupiahAmount(subject) || parseRupiahAmount(text);
}

function extractAdminFee(text) {
  const m = text.match(/(?:Biaya\s+Admin|Biaya\s+Transaksi|Admin\s+Fee|Biaya)\s*[:\-]?\s*(?:Rp\.?|IDR)\s*([0-9][0-9.,]*)/i);
  return m ? parseRupiahAmount(`Rp ${m[1]}`) || 0 : 0;
}

function detectBankSource(from = '', subject = '', body = '') {
  const f = from.toLowerCase();
  const haystack = `${from} ${subject} ${body}`.toLowerCase();
  if (f.includes('jago.com') || haystack.includes('bank jago') || haystack.includes('kantong jago') || haystack.includes('jago.com')) {
    return { account_id: 'bank_jago', bank_source: 'Bank Jago' };
  }
  if (f.includes('bankmandiri.co.id') || haystack.includes("livin'") || haystack.includes('livin by mandiri') || haystack.includes('bank mandiri') || haystack.includes('mandiri')) {
    return { account_id: 'livin_mandiri', bank_source: "Livin' by Mandiri" };
  }
  if (f.includes('bca.co.id') || haystack.includes('mybca') || haystack.includes('bca mobile') || haystack.includes('m-bca') || haystack.includes('klikbca') || haystack.includes('bank bca') || haystack.includes('tahapan bca')) {
    return { account_id: 'bca', bank_source: 'BCA' };
  }
  if (f.includes('bni.co.id') || haystack.includes('wondr') || haystack.includes('bni mobile') || haystack.includes('bank bni') || haystack.includes('taplus bni') || /\bbni\b/.test(haystack)) {
    return { account_id: 'bni', bank_source: 'BNI' };
  }
  if (f.includes('bankbsi.co.id') || haystack.includes('byond') || haystack.includes('bsi mobile') || haystack.includes('bank syariah indonesia') || /\bbsi\b/.test(haystack)) {
    return { account_id: 'bsi', bank_source: 'BSI' };
  }
  if (f.includes('btn.co.id') || haystack.includes('btn mobile') || haystack.includes('bale by btn') || haystack.includes('bank btn') || /\bbtn\b/.test(haystack)) {
    return { account_id: 'btn', bank_source: 'BTN' };
  }
  if (f.includes('bri.co.id') || haystack.includes('brimo') || haystack.includes('bank bri') || haystack.includes('britama') || /\bbri\b/.test(haystack)) {
    return { account_id: 'bri', bank_source: 'BRI' };
  }
  return null;
}

function isNonTransactionEmail(subject = '', body = '') {
  const s = `${subject} ${body.slice(0, 400)}`.toLowerCase();
  const ignoreKeywords = [
    'kode otp', 'otp anda', 'kode verifikasi', 'verification code', 'reset password',
    'ubah password', 'login baru', 'perangkat baru', 'promo spesial', 'diskon hingga',
    'cashback hingga', 'newsletter', 'e-statement', 'mutasi rekening bulanan',
    'syarat dan ketentuan', 'perubahan kebijakan', 'gagal diproses', 'transaksi gagal', 'dibatalkan',
  ];
  return ignoreKeywords.some((k) => s.includes(k));
}

function detectTransactionType(subject = '', body = '') {
  const subj = subject.toLowerCase();
  const combined = `${subject}\n${body}`.toLowerCase();

  // Strong incoming signals that unambiguously mean money came IN, even if the email also says "Transaksi Anda Berhasil"
  const strongIncomeSignals = [
    'uang masuk',
    'dana masuk',
    'transfer masuk',
    'dana telah masuk',
    'uang telah masuk',
    'masuk ke rekening',
    'diterima di rekening',
    'kamu baru saja menerima uang',
    'anda baru saja menerima',
    'anda menerima uang',
    'anda menerima dana',
    'telah menerima dana',
    'telah menerima transfer',
    'telah menerima uang',
    'menerima transfer',
    'penerimaan dana',
    'penerimaan transfer',
    'berhasil diterima',
    'transfer diterima',
    'transaksi kredit',
    'kredit sebesar',
    'kredit ke rekening',
    'penambahan saldo',
    'terima transfer',
    'received money',
    'incoming transfer',
    'bunga kantong',
    'bunga tabungan',
    'cashback masuk',
    'refund berhasil',
    'gaji masuk',
    'payroll',
    'setoran tunai',
  ];

  const expenseSignals = [
    'pembayaran berhasil', 'pembayaran qris', 'transaksi qris', 'transfer keluar',
    'uang keluar', 'dana keluar', 'transaksi debit', 'debit sebesar',
    'pembelian berhasil', 'top up berhasil', 'top-up berhasil', 'tarik tunai', 'bayar tagihan',
    'kartu debit', 'auto debit', 'kamu baru saja bayar', 'kamu baru saja transfer',
    'payment successful',
  ];

  const hasStrongIncome = strongIncomeSignals.some((k) => combined.includes(k));
  const hasExplicitExpense = expenseSignals.some((k) => combined.includes(k));

  if (hasStrongIncome && !hasExplicitExpense) return 'income';
  if (hasStrongIncome && (subj.includes('terima') || subj.includes('masuk') || subj.includes('kredit') || !subj.includes('bayar'))) {
    return 'income';
  }
  return 'expense';
}

function extractPaymentMethod(subject = '', body = '') {
  const text = `${subject} ${body}`.toLowerCase();
  if (text.includes('qris')) return 'QRIS';
  if (text.includes('virtual account') || text.includes('va ')) return 'Virtual Account';
  if (text.includes('kartu debit') || text.includes('visa') || text.includes('debit card')) return 'Kartu Debit';
  if (text.includes('bi-fast') || text.includes('bifast')) return 'BI-FAST';
  if (text.includes('top up') || text.includes('top-up') || text.includes('e-wallet')) return 'Top Up';
  if (text.includes('auto debit') || text.includes('autodebit')) return 'Auto Debit';
  if (text.includes('tarik tunai') || text.includes('atm')) return 'Tarik Tunai';
  if (text.includes('transfer')) return 'Transfer';
  if (text.includes('pembayaran') || text.includes('bayar')) return 'Pembayaran';
  return 'Transaksi Bank';
}

function extractPocketName(body = '') {
  const m = body.match(/(?:Kantong|Sumber\s+Dana|Dari\s+Kantong|Ke\s+Kantong|Rekening\s+Sumber)\s*[:\-]?\s*([^\n\r|]{2,45})/i);
  return m ? m[1].trim().replace(/\s+/g, ' ') : '';
}

function extractMerchant(subject = '', body = '', type = 'expense') {
  const patterns =
    type === 'income'
      ? [
          /(?:Dari|Pengirim|Nama\s+Pengirim|Sumber\s+Dana|From)\s*[:\-]\s*([^\n\r|]{2,60})/i,
          /(?:menerima\s+uang\s+(?:sebesar\s+[^\s]+\s+)?dari)\s+([^\n\r.,]{2,50})/i,
        ]
      : [
          /(?:Merchant|Nama\s+Merchant|Toko|Penyedia\s+Jasa|Biller)\s*[:\-]\s*([^\n\r|]{2,60})/i,
          /(?:Penerima|Nama\s+Penerima|Tujuan|Transfer\s+ke|Ke|Tujuan\s+Transaksi|Kepada)\s*[:\-]\s*([^\n\r|]{2,60})/i,
          /(?:pembayaran\s+(?:QRIS\s+)?(?:ke|di))\s+([^\n\r.,]{2,50})/i,
          /(?:transaksi\s+di)\s+([^\n\r.,]{2,50})/i,
        ];

  for (const re of patterns) {
    const m = body.match(re) || subject.match(re);
    if (m && m[1]) {
      const cleaned = m[1].replace(/^\s*[-–:]\s*/, '').replace(/\s*\(.*?\)\s*$/, '').replace(/\s+/g, ' ').trim();
      if (cleaned.length >= 2 && !/^rp\.?\s*\d/i.test(cleaned)) return cleaned.slice(0, 64);
    }
  }

  const subjClean = subject
    .replace(/^(re|fwd):\s*/i, '')
    .replace(/notifikasi\s+transaksi\s*/i, '')
    .replace(/livin'?\s*by\s*mandiri\s*[-:]?\s*/i, '')
    .replace(/bank\s*jago\s*[-:]?\s*/i, '')
    .trim();
  return subjClean.slice(0, 64) || (type === 'income' ? 'Dana Masuk' : 'Transaksi');
}

export async function categorizeTransaction(userId, merchant = '', description = '', type = 'expense') {
  const haystack = `${merchant} ${description}`.toLowerCase();

  if ((haystack.includes('bank jago') || haystack.includes('jago')) && (haystack.includes('mandiri') || haystack.includes('livin'))) {
    return { category_id: 'internal_transfer', allocation_group: 'transfer', type: 'transfer', confidence: 0.92 };
  }

  const [rules, cats] = await Promise.all([
    queryAll('SELECT keyword, category_id, allocation_group FROM merchant_rules WHERE user_id = ?', [userId]),
    queryAll('SELECT id, type FROM categories WHERE user_id = ?', [userId]),
  ]);
  const catTypeMap = new Map(cats.map((c) => [c.id, c.type]));

  let bestMatch = null;
  for (const rule of rules) {
    const kw = rule.keyword.toLowerCase();
    if (!kw || !haystack.includes(kw)) continue;
    const cType = catTypeMap.get(rule.category_id);
    if (!cType) continue;
    if (type === 'income' && cType !== 'income') continue;
    if (type === 'expense' && cType === 'income') continue;
    if (!bestMatch || kw.length > bestMatch.keyword.length) bestMatch = rule;
  }

  if (bestMatch) {
    return { category_id: bestMatch.category_id, allocation_group: bestMatch.allocation_group, type, confidence: 0.95 };
  }
  if (type === 'income') {
    return { category_id: 'other_income', allocation_group: 'income', type: 'income', confidence: 0.72 };
  }
  return { category_id: 'other_expense', allocation_group: 'wants', type: 'expense', confidence: 0.68 };
}

async function refineWithGeminiIfConfigured(userId, parsed, email) {
  const apiKey = (await getUserSetting(userId, 'gemini_api_key', '')) || (await getAppConfig('gemini_api_key', ''));
  if (!apiKey || parsed.ai_confidence >= 0.88) return parsed;

  try {
    const categories = await queryAll('SELECT id, name, type, allocation_group FROM categories WHERE user_id = ?', [userId]);
    const catList = categories.map((c) => `${c.id} (${c.name}, ${c.type}, ${c.allocation_group})`).join(', ');

    const prompt = `Kamu adalah AI parser transaksi bank Indonesia (Bank Jago & Livin' by Mandiri).
Ekstrak JSON valid (tanpa markdown) dari email notifikasi bank berikut:
From: ${email.from}
Subject: ${email.subject}
Body:
${(email.text || '').slice(0, 1500)}
Kategori: ${catList}
Format JSON: {"type":"expense|income|transfer","amount":number,"merchant":"string","category_id":"string","payment_method":"string","description":"string"}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
        }),
      }
    );

    if (!res.ok) return parsed;
    const data = await res.json();
    const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawJson) return parsed;

    const ai = JSON.parse(rawJson);
    const validCat = categories.find((c) => c.id === ai.category_id);

    return {
      ...parsed,
      type: ['expense', 'income', 'transfer'].includes(ai.type) ? ai.type : parsed.type,
      amount: typeof ai.amount === 'number' && ai.amount > 0 ? Math.round(ai.amount) : parsed.amount,
      merchant: ai.merchant ? String(ai.merchant).slice(0, 64) : parsed.merchant,
      category_id: validCat ? validCat.id : parsed.category_id,
      allocation_group: validCat ? validCat.allocation_group : parsed.allocation_group,
      payment_method: ai.payment_method || parsed.payment_method,
      description: ai.description || parsed.description,
      ai_confidence: 0.97,
    };
  } catch {
    return parsed;
  }
}

export function buildDedupeHash({ account_id, type, amount, merchant, occurred_at }) {
  const day = String(occurred_at).slice(0, 13);
  return crypto
    .createHash('sha256')
    .update(`${account_id}|${type}|${Math.round(amount)}|${merchant.toLowerCase().trim()}|${day}`)
    .digest('hex')
    .slice(0, 32);
}

export async function parseBankEmail(userId, email) {
  const from = email.from || '';
  const subject = email.subject || '';
  const text = (email.text || '').replace(/\r\n/g, '\n');

  const bank = detectBankSource(from, subject, text);
  if (!bank || isNonTransactionEmail(subject, text)) return null;

  const amount = extractAmount(text, subject);
  if (!amount || amount <= 0) return null;

  const rawType = detectTransactionType(subject, text);
  const merchant = extractMerchant(subject, text, rawType);
  const paymentMethod = extractPaymentMethod(subject, text);
  const pocketName = extractPocketName(text);
  const adminFee = extractAdminFee(text);

  const cat = await categorizeTransaction(userId, merchant, `${subject} ${text.slice(0, 300)}`, rawType);
  const occurredAt = email.date ? new Date(email.date).toISOString() : new Date().toISOString();

  let result = {
    gmail_message_id: email.messageId || null,
    account_id: bank.account_id,
    bank_source: bank.bank_source,
    type: cat.type,
    amount,
    admin_fee: adminFee,
    merchant,
    description: `${paymentMethod} via ${bank.bank_source}${pocketName ? ` (${pocketName})` : ''}`,
    category_id: cat.category_id,
    allocation_group: cat.allocation_group,
    payment_method: paymentMethod,
    pocket_name: pocketName,
    occurred_at: occurredAt,
    raw_email_from: from.slice(0, 120),
    raw_email_subject: subject.slice(0, 180),
    raw_email_snippet: text.replace(/\s+/g, ' ').trim().slice(0, 360),
    ai_confidence: cat.confidence,
    is_manual: 0,
    is_demo: email.isDemo ? 1 : 0,
  };

  result = await refineWithGeminiIfConfigured(userId, result, email);
  result.dedupe_hash = buildDedupeHash(result);
  return result;
}

/**
 * Parse real-time Android/iOS Push Notifications (e.g. via MacroDroid webhook)
 * from Livin' by Mandiri & Bank Jago — especially for incoming money that doesn't send email!
 */
export async function parsePushNotification(userId, { app = '', title = '', text = '', date = null } = {}) {
  const appStr = String(app || '').trim();
  const titleStr = String(title || '').trim();
  const textStr = String(text || '').trim();
  const combined = `${appStr} ${titleStr} ${textStr}`.toLowerCase();

  // Detect bank from app package/name or notification text (Jago, Livin', BCA, BNI, BSI)
  let bank = null;
  if (combined.includes('jago') || combined.includes('com.jago') || combined.includes('kantong')) {
    bank = { account_id: 'bank_jago', bank_source: 'Bank Jago' };
  } else if (combined.includes('livin') || combined.includes('mandiri') || combined.includes('bmri')) {
    bank = { account_id: 'livin_mandiri', bank_source: "Livin' by Mandiri" };
  } else if (combined.includes('mybca') || combined.includes('m-bca') || combined.includes('com.bca') || /\bbca\b/.test(combined)) {
    bank = { account_id: 'bca', bank_source: 'BCA' };
  } else if (combined.includes('wondr') || combined.includes('bni') || combined.includes('com.bni')) {
    bank = { account_id: 'bni', bank_source: 'BNI' };
  } else if (combined.includes('byond') || combined.includes('bankbsi') || combined.includes('syariah indonesia') || /\bbsi\b/.test(combined) || combined.includes('com.bsm')) {
    bank = { account_id: 'bsi', bank_source: 'BSI' };
  }

  if (!bank) return null;
  if (isNonTransactionEmail(titleStr, textStr)) return null;

  const amount = extractAmount(textStr, titleStr);
  if (!amount || amount <= 0) return null;

  // Push notifications for incoming transfers often use short phrases like "menerima Rp", "masuk ke", "+Rp"
  const pushIncomeHints = [
    'masuk',
    'menerima',
    'diterima',
    'terima',
    'kredit',
    'ditambahkan',
    'cashback',
    'refund',
    'bunga',
    'gaji',
    'payroll',
    '+rp',
    '+ rp',
  ];
  const pushExpenseHints = [
    'berhasil bayar',
    'pembayaran',
    'qris',
    'debit',
    'keluar',
    'berhasil transfer ke',
    'transfer ke',
    'top up berhasil',
    'pembelian',
    'tarik tunai',
  ];

  const hasInc = pushIncomeHints.some((k) => combined.includes(k));
  const hasExp = pushExpenseHints.some((k) => combined.includes(k));
  const rawType = hasInc && !hasExp ? 'income' : detectTransactionType(titleStr, textStr);

  // Extract sender/merchant from short notification sentence first ("dari X", "ke Y")
  let merchant = '';
  const dariMatch = textStr.match(/(?:dari|from)\s+([A-Za-z0-9 .,'&-]{2,45}?)(?:\s+(?:ke|di|sebesar|senilai|pada|via)|[.,\n]|$)/i);
  const keMatch = textStr.match(/(?:ke|di|to)\s+([A-Za-z0-9 .,'&-]{2,45}?)(?:\s+(?:sebesar|senilai|pada|via)|[.,\n]|$)/i);
  if (rawType === 'income' && dariMatch?.[1]) {
    merchant = dariMatch[1].trim();
  } else if (rawType === 'expense' && keMatch?.[1]) {
    merchant = keMatch[1].trim();
  }
  if (!merchant) {
    merchant = extractMerchant(titleStr, textStr, rawType);
  }
  if (!merchant || /^(livin'?|bank jago|dana masuk|uang masuk!?|notifikasi)$/i.test(merchant)) {
    merchant = rawType === 'income' ? `Dana Masuk ${bank.bank_source}` : `Transaksi ${bank.bank_source}`;
  }

  const paymentMethod = extractPaymentMethod(titleStr, textStr) || 'Notifikasi HP';
  const pocketName = extractPocketName(textStr);
  const cat = await categorizeTransaction(userId, merchant, `${titleStr} ${textStr}`, rawType);
  const occurredAt = date ? new Date(date).toISOString() : new Date().toISOString();

  let result = {
    gmail_message_id: null,
    account_id: bank.account_id,
    bank_source: bank.bank_source,
    type: cat.type,
    amount,
    admin_fee: 0,
    merchant: merchant.slice(0, 64),
    description: `Auto Notifikasi HP (${bank.bank_source})${pocketName ? ` · ${pocketName}` : ''}`,
    category_id: cat.category_id,
    allocation_group: cat.allocation_group,
    payment_method: paymentMethod === 'Transaksi Bank' ? 'Notifikasi HP' : paymentMethod,
    pocket_name: pocketName,
    occurred_at: occurredAt,
    raw_email_from: `Notifikasi HP (${appStr || bank.bank_source})`.slice(0, 120),
    raw_email_subject: titleStr.slice(0, 180) || `Notifikasi ${bank.bank_source}`,
    raw_email_snippet: textStr.replace(/\s+/g, ' ').trim().slice(0, 360),
    ai_confidence: cat.confidence,
    is_manual: 0,
    is_demo: 0,
  };

  result = await refineWithGeminiIfConfigured(userId, result, {
    from: result.raw_email_from,
    subject: result.raw_email_subject,
    text: textStr,
  });
  result.dedupe_hash = buildDedupeHash(result);
  return result;
}

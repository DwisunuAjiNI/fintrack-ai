import { queryAll, execute, getUserSetting, getAppConfig, ensureDefaultBanksForUser } from './db.js';
import { getDashboardData } from './analytics.js';
import { categorizeTransaction, buildDedupeHash } from './parser.js';
import { insertParsedTransaction } from './gmailSync.js';

function rp(amount) {
  return `Rp ${Math.round(Number(amount || 0)).toLocaleString('id-ID')}`;
}

/**
 * Detect & save quick natural-language transaction logging from AI Chat
 * e.g. "masuk 5jt bca gaji", "beli kopi 38rb bni", "keluar 120k bsi bensin"
 */
async function tryQuickChatLog(userId, text) {
  const q = text.trim();
  const lower = q.toLowerCase();

  // Must NOT be a question
  if (lower.includes('?') || /^(berapa|kenapa|gimana|bagaimana|bandingkan|ringkasan|alokasi|apa|siapa)/i.test(lower)) {
    return null;
  }

  // Must start with or contain an action verb for logging
  const isIncomeVerb = /\b(masuk|dapet|dapat|terima|gaji masuk|pemasukan|income|transfer masuk)\b/i.test(lower);
  const isExpenseVerb = /\b(keluar|beli|bayar|jajan|pengeluaran|transfer keluar|top\s?up|catat)\b/i.test(lower);
  if (!isIncomeVerb && !isExpenseVerb) return null;

  // Parse shorthand Indonesian amount: "5jt", "1.5jt", "250rb", "45k", "Rp 50.000", "50000"
  const amtMatch = lower.match(/(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(jt|juta|rb|ribu|k)?\b/i);
  if (!amtMatch) return null;

  let rawNum = amtMatch[1];
  const unit = (amtMatch[2] || '').toLowerCase();
  let amount = 0;
  if (unit === 'jt' || unit === 'juta') {
    amount = Math.round(parseFloat(rawNum.replace(',', '.')) * 1_000_000);
  } else if (unit === 'rb' || unit === 'ribu' || unit === 'k') {
    amount = Math.round(parseFloat(rawNum.replace(',', '.')) * 1_000);
  } else {
    amount = Math.round(parseFloat(rawNum.replace(/\./g, '').replace(',', '.')));
  }
  if (!Number.isFinite(amount) || amount < 100) return null;

  const type = isIncomeVerb && !/\b(beli|bayar|jajan|keluar)\b/i.test(lower) ? 'income' : 'expense';

  // Detect bank mentioned
  let account_id = 'cash_other';
  let bank_source = 'Tunai / Lainnya';
  if (/\bjago\b/i.test(lower)) {
    account_id = 'bank_jago';
    bank_source = 'Bank Jago';
  } else if (/\b(livin|mandiri)\b/i.test(lower)) {
    account_id = 'livin_mandiri';
    bank_source = "Livin' by Mandiri";
  } else if (/\b(bca|mybca)\b/i.test(lower)) {
    account_id = 'bca';
    bank_source = 'BCA';
  } else if (/\b(bni|wondr)\b/i.test(lower)) {
    account_id = 'bni';
    bank_source = 'BNI';
  } else if (/\b(bsi|byond)\b/i.test(lower)) {
    account_id = 'bsi';
    bank_source = 'BSI';
  }

  // Clean merchant/description from remaining words
  const cleaned = q
    .replace(amtMatch[0], ' ')
    .replace(/\b(baru|barusan|tadi|catat|catet|masuk|keluar|beli|bayar|jajan|dapet|dapat|terima|di|ke|dari|pakai|pake|via|bank|jago|livin'?|mandiri|bca|mybca|bni|wondr|bsi|byond|tunai|cash|rp\.?)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const merchant = cleaned.length >= 2 ? cleaned.slice(0, 64) : type === 'income' ? `Pemasukan ${bank_source}` : `Pengeluaran ${bank_source}`;

  await ensureDefaultBanksForUser(userId);
  const cat = await categorizeTransaction(userId, merchant, q, type);
  const now = new Date().toISOString();

  await insertParsedTransaction(userId, {
    gmail_message_id: null,
    dedupe_hash: `${buildDedupeHash({ account_id, type, amount, merchant, occurred_at: now })}-${Date.now()}`,
    account_id,
    bank_source,
    type: cat.type,
    amount,
    admin_fee: 0,
    merchant,
    description: `Dicatat cepat via AI Chat: "${q.slice(0, 120)}"`,
    category_id: cat.category_id,
    allocation_group: cat.allocation_group,
    payment_method: 'AI Chat',
    pocket_name: '',
    occurred_at: now,
    raw_email_from: '',
    raw_email_subject: '',
    raw_email_snippet: '',
    ai_confidence: 1.0,
    is_manual: 1,
    is_demo: 0,
  });

  return `✅ **Berhasil dicatat!**\n• **${type === 'income' ? 'Pemasukan' : 'Pengeluaran'}:** ${rp(amount)}\n• **Keterangan:** ${merchant}\n• **Rekening:** ${bank_source}\n\nDashboard & alokasi kamu sudah otomatis diperbarui!`;
}

export async function generateAgentInsights(userId, period = 'month', date = null) {
  const data = await getDashboardData(userId, { period, date });
  const insights = [];

  if (data.summary.tx_count === 0) {
    insights.push({
      id: 'empty-state',
      type: 'info',
      badge: 'AI Agent Siap',
      title: 'Belum ada transaksi di periode ini',
      body: 'Klik "Sync Gmail" untuk memindai email Bank Jago & Livin\' by Mandiri kamu secara otomatis, atau coba Simulasi Demo.',
    });
    return insights;
  }

  const topCat = data.category_breakdown.find((c) => c.total > 0);
  if (topCat) {
    insights.push({
      id: 'top-cat',
      type: topCat.budget_pct >= 90 ? 'warning' : 'insight',
      badge: 'Pengeluaran Terbesar',
      title: `${topCat.name} mendominasi ${topCat.share_pct}%`,
      body: `Total ${rp(topCat.total)} dari ${topCat.count} transaksi.${
        topCat.period_budget > 0 ? ` Terpakai ${topCat.budget_pct}% dari anggaran (${rp(topCat.period_budget)}).` : ''
      }`,
    });
  }

  const overBudget = data.category_breakdown.filter((c) => c.period_budget > 0 && c.budget_pct >= 85);
  if (overBudget.length > 0) {
    const names = overBudget.slice(0, 2).map((c) => `${c.name} (${c.budget_pct}%)`).join(', ');
    insights.push({
      id: 'budget-alert',
      type: 'danger',
      badge: 'Peringatan Budget',
      title: `${overBudget.length} kategori mendekati/melewati batas`,
      body: `Perhatikan ${names}. Pertimbangkan untuk menahan transaksi non-esensial sampai periode berikutnya.`,
    });
  }

  const wants = data.allocation.groups.find((g) => g.id === 'wants');
  const savings = data.allocation.groups.find((g) => g.id === 'savings');
  if (wants && wants.pct > wants.target_pct + 5) {
    insights.push({
      id: 'wants-high',
      type: 'warning',
      badge: 'Alokasi Gaya Hidup',
      title: `Gaya hidup ${wants.pct}% (target ${wants.target_pct}%)`,
      body: `Pengeluaran keinginan mencapai ${rp(wants.amount)}. Mengurangi belanja impulsif bisa meningkatkan tabungan kamu.`,
    });
  } else if (savings && data.summary.income > 0) {
    insights.push({
      id: 'savings-rate',
      type: savings.pct >= savings.target_pct ? 'success' : 'insight',
      badge: 'Rasio Tabungan',
      title: `Savings rate kamu ${savings.pct}%`,
      body:
        savings.pct >= savings.target_pct
          ? `Mantap! Total tabungan & investasi ${rp(savings.amount)} sudah melampaui target ${savings.target_pct}%.`
          : `Saat ini ${rp(savings.amount)} dari target ${savings.target_pct}%.`,
    });
  }

  const jago = data.accounts.find((a) => a.id === 'bank_jago');
  const livin = data.accounts.find((a) => a.id === 'livin_mandiri');
  if (jago && livin && (jago.period_expense > 0 || livin.period_expense > 0)) {
    const dominant = jago.period_expense >= livin.period_expense ? jago : livin;
    const other = dominant === jago ? livin : jago;
    insights.push({
      id: 'bank-compare',
      type: 'info',
      badge: "Jago vs Livin'",
      title: `${dominant.name} paling aktif untuk pengeluaran`,
      body: `${dominant.name}: ${rp(dominant.period_expense)} (${dominant.period_count}x) vs ${other.name}: ${rp(other.period_expense)} (${other.period_count}x).`,
    });
  }

  return insights.slice(0, 4);
}

export async function askFinanceAgent(userId, userMessage) {
  const text = String(userMessage || '').trim();
  if (!text) return { reply: 'Halo! Tanyakan apa saja tentang pengeluaran, pemasukan, atau alokasi keuangan kamu.' };

  const now = new Date().toISOString();
  await execute('INSERT INTO ai_chat_history (user_id, role, content, created_at) VALUES (?, ?, ?, ?)', [
    userId,
    'user',
    text,
    now,
  ]);

  // Check if user wants to quick-log a transaction via natural language chat
  const quickReply = await tryQuickChatLog(userId, text);
  if (quickReply) {
    await execute('INSERT INTO ai_chat_history (user_id, role, content, created_at) VALUES (?, ?, ?, ?)', [
      userId,
      'assistant',
      quickReply,
      new Date().toISOString(),
    ]);
    return { reply: quickReply, created_transaction: true };
  }

  const [monthData, weekData, dayData] = await Promise.all([
    getDashboardData(userId, { period: 'month' }),
    getDashboardData(userId, { period: 'week' }),
    getDashboardData(userId, { period: 'day' }),
  ]);

  const rawUserKey = String((await getUserSetting(userId, 'gemini_api_key', '')) || '').trim();
  const rawAppKey = String((await getAppConfig('gemini_api_key', '')) || '').trim();
  const rawEnvKey = String(process.env.GEMINI_API_KEY || '').trim();

  const candidateKeys = [rawUserKey, rawAppKey, rawEnvKey].filter(
    (k, idx, arr) => k && !k.includes('••••') && arr.indexOf(k) === idx
  );
  const userLang = (await getUserSetting(userId, 'language', 'id')) || 'id';

  let reply = '';
  let lastGeminiError = '';

  for (const key of candidateKeys) {
    const result = await tryGeminiChat(userId, text, { dayData, weekData, monthData }, key, userLang);
    if (result.text) {
      reply = result.text;
      break;
    }
    if (result.error) lastGeminiError = result.error;
  }

  if (!reply) {
    const isFinanceQuery =
      /(saldo|uang|pengeluaran|pemasukan|transaksi|budget|anggaran|alokasi|jago|livin|mandiri|bca|bni|bsi|bri|btn|boros|hemat|cashflow|ringkasan|investasi|tabungan|dana darurat|inflasi|gaji|kopi|makan|belanja|tagihan|bisa apa|fitur|halo|hai|hello|hi|makasih|terima kasih)/i.test(
        text
      );
    if (isFinanceQuery || candidateKeys.length === 0) {
      reply = buildLocalIntelligentReply(text, { dayData, weekData, monthData }, candidateKeys.length > 0);
    } else {
      reply =
        userLang === 'en'
          ? `I couldn't reach Gemini AI right now (${lastGeminiError || 'API key error'}). Please verify your \`GEMINI_API_KEY\` in Vercel Environment Variables and redeploy.`
          : `Maaf, koneksi ke **Gemini AI** sedang gagal (${lastGeminiError || 'API key tidak valid'}). Pastikan nilai \`GEMINI_API_KEY\` di Vercel Environment Variables benar (dimulai dengan \`AIza...\`) lalu Redeploy.`;
    }
  }

  await execute('INSERT INTO ai_chat_history (user_id, role, content, created_at) VALUES (?, ?, ?, ?)', [
    userId,
    'assistant',
    reply,
    new Date().toISOString(),
  ]);
  return { reply };
}

async function tryGeminiChat(userId, userMessage, { dayData, weekData, monthData }, apiKey, userLang = 'id') {
  try {
    const context = {
      hari_ini: {
        label: dayData.period.label,
        pemasukan: dayData.summary.income,
        pengeluaran: dayData.summary.expense,
        transaksi: dayData.recent_transactions.slice(0, 8).map((t) => `${t.merchant}: ${rp(t.amount)} (${t.type}, ${t.bank_source})`),
      },
      minggu_ini: {
        label: weekData.period.label,
        pemasukan: weekData.summary.income,
        pengeluaran: weekData.summary.expense,
        rata_harian: weekData.summary.avg_daily_expense,
      },
      bulan_ini: {
        label: monthData.period.label,
        pemasukan: monthData.summary.income,
        pengeluaran: monthData.summary.expense,
        cashflow_bersih: monthData.summary.net_cashflow,
        savings_rate_pct: monthData.summary.savings_rate,
        alokasi: monthData.allocation.groups.map((g) => ({ kelompok: g.name, nominal: g.amount, persen: g.pct, target_persen: g.target_pct })),
        per_bank: monthData.accounts.map((a) => ({ bank: a.name, saldo: a.current_balance, pemasukan_bulan: a.period_income, pengeluaran_bulan: a.period_expense })),
        top_kategori: monthData.category_breakdown.filter((c) => c.total > 0).slice(0, 8).map((c) => ({ kategori: c.name, total: c.total, budget: c.period_budget, persen_budget: c.budget_pct })),
        top_merchant: monthData.top_merchants,
      },
    };

    const recentHistory = (
      await queryAll('SELECT role, content FROM ai_chat_history WHERE user_id = ? ORDER BY id DESC LIMIT 6', [userId])
    ).reverse();

    const langDirective =
      userLang === 'en'
        ? 'Respond in clear, friendly, natural English.'
        : 'Jawab dalam bahasa Indonesia yang natural, cerdas, jelas, dan ramah.';

    const systemPrompt = `Kamu adalah FinTrack AI — asisten AI serba bisa yang sangat pintar (seperti Gemini) dan juga memiliki akses langsung ke data keuangan pribadi pengguna.
${langDirective}
Aturan penting:
1. Kamu BISA dan WAJIB menjawab SEMUA jenis pertanyaan pengguna — termasuk pengetahuan umum, tokoh dunia/Indonesia, sejarah, sains, teknologi, coding, bisnis, maupun obrolan santai. JANGAN membatasi diri hanya pada topik aplikasi ini.
2. JANGAN menyebutkan data keuangan pengguna kecuali pengguna memang bertanya tentang keuangan/transaksi/saldo/budget/bank mereka.
3. Jika pengguna bertanya tentang keuangannya (pengeluaran, pemasukan, saldo, bank, alokasi, batas dana bulanan, merchant, saran hemat), gunakan data aktual berikut secara akurat (dalam Rupiah):
${JSON.stringify(context)}
4. Jawab langsung ke inti pertanyaan dengan rapi dan informatif.`;

    // Sanitize multi-turn history so Gemini NEVER rejects with HTTP 400 (must start with 'user' and strictly alternate)
    const rawTurns = recentHistory
      .slice(0, -1)
      .filter((m) => m && String(m.content || '').trim())
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        text: String(m.content).trim(),
      }));

    const sanitized = [];
    for (const turn of rawTurns) {
      if (sanitized.length === 0 && turn.role !== 'user') continue;
      if (sanitized.length > 0 && sanitized[sanitized.length - 1].role === turn.role) {
        sanitized[sanitized.length - 1].text += `\n${turn.text}`;
      } else {
        sanitized.push({ ...turn });
      }
    }
    if (sanitized.length > 0 && sanitized[sanitized.length - 1].role === 'user') {
      sanitized.pop();
    }

    const contents = [
      ...sanitized.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
      { role: 'user', parts: [{ text: userMessage }] },
    ];

    const models = [
      'gemini-2.5-flash',
      'gemini-3.5-flash',
      'gemini-3.5-flash-lite',
      'gemini-2.5-flash-lite',
      'gemini-flash-latest',
    ];
    let lastErr = '';

    const callModel = async (modelName) => {
      const cleanName = modelName.replace(/^models\//, '');
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${cleanName}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
          }),
        }
      );
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        lastErr = `${cleanName} HTTP ${res.status}: ${errBody?.error?.message || res.statusText}`;
        console.error('[FinTrack Gemini Error]', lastErr);
        return '';
      }
      const json = await res.json();
      return json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
    };

    for (const model of models) {
      const out = await callModel(model);
      if (out) return { text: out, error: '' };
    }

    // Auto-discover any active Gemini flash model from the API key if static names changed
    try {
      const listRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
      );
      if (listRes.ok) {
        const listJson = await listRes.json();
        const available = (listJson.models || []).filter(
          (m) =>
            Array.isArray(m.supportedGenerationMethods) &&
            m.supportedGenerationMethods.includes('generateContent') &&
            /gemini/i.test(m.name)
        );
        const preferred =
          available.find((m) => /flash/i.test(m.name) && !/embedding|tts|image|audio/i.test(m.name)) ||
          available[0];
        if (preferred?.name) {
          const out = await callModel(preferred.name);
          if (out) return { text: out, error: '' };
        }
      }
    } catch {
      // ignore discovery error
    }

    return { text: '', error: lastErr };
  } catch (err) {
    console.error('[FinTrack Gemini Exception]', err?.message);
    return { text: '', error: err?.message || 'Network error' };
  }
}

function buildLocalIntelligentReply(text, { dayData, weekData, monthData }, hasGeminiKey = false) {
  const q = text.toLowerCase().trim();

  // Natural conversational intents (so it never dumps a random summary!)
  if (/^(halo|hai|hello|hi|pagi|siang|sore|malam|hey|p)\b/i.test(q)) {
    return 'Halo! Ada yang bisa aku bantu soal keuanganmu hari ini? Kamu bisa tanya pengeluaran terbesar, bandingkan transaksi antar bank, cek alokasi 50/30/20, atau langsung catat transaksi (misal: `beli kopi 38rb jago`).';
  }

  if (q.includes('bisa apa') || q.includes('fitur') || q.includes('siapa kamu') || q.includes('help') || q.includes('bantuan')) {
    return [
      'Aku **FinTrack AI**, asisten keuangan pribadimu! Ini yang bisa aku bantu:',
      '• **Analisis Pengeluaran & Pemasukan** harian, mingguan, hingga bulanan.',
      '• **Bandingkan Rekening** (Bank Jago, Livin\' by Mandiri, BCA, BNI, BSI).',
      '• **Cek Kesehatan Alokasi 50/30/20** dan kategori yang mendekati batas budget.',
      '• **Cari Pengeluaran Terbesar & Tips Hemat** berdasarkan merchant terbesarmu.',
      '• **Catat Transaksi Cepat lewat Chat** — cukup ketik misal: `beli kopi 38rb jago` atau `masuk 5jt mandiri gaji`.',
      !hasGeminiKey ? '\n💡 *Tips:* Masukkan **Gemini API Key** (gratis dari Google AI Studio) di menu **Pengaturan** atau env `GEMINI_API_KEY` di Vercel supaya aku bisa ngobrol lebih fleksibel dan pintar dengan Gemini 2.5 Flash!' : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (/^(makasih|terima kasih|thanks|thank you|oke|ok|sip|mantap)\b/i.test(q)) {
    return 'Sama-sama! Kalau butuh cek pengeluaran, budget, atau mau catat transaksi lagi, tinggal chat aku aja ya.';
  }

  // General financial education questions (BEFORE personal data keyword triggers!)
  const isKnowledgeQuestion =
    /(apa itu|apa yang kamu ketahui|jelaskan|pengertian|cara mulai|tips belajar|bedanya|perbedaan|gimana cara)/i.test(q);

  if (isKnowledgeQuestion && (q.includes('investasi') || q.includes('reksadana') || q.includes('saham') || q.includes('obligasi') || q.includes('emas'))) {
    return [
      '**Investasi** adalah menempatkan dana pada aset produktif agar nilainya bertumbuh di atas inflasi dalam jangka menengah–panjang.',
      '',
      '**Instrumen populer untuk pemula di Indonesia:**',
      '• **Reksadana Pasar Uang (RDPU):** Risiko paling rendah, likuid, cocok untuk dana darurat atau tujuan < 1 tahun (return ~4–6%/tahun).',
      '• **Obligasi Negara (SBN / ORI / SBR):** Dijamin pemerintah, kupon rutin tiap bulan (~6–6.5%/tahun).',
      '• **Reksadana Pendapatan Tetap / Campuran:** Cocok untuk target 2–5 tahun.',
      '• **Saham & Reksadana Saham:** Potensi return tertinggi untuk jangka panjang (> 5 tahun), tapi fluktuasinya tinggi.',
      '• **Emas:** Cocok untuk lindung nilai (hedging) terhadap inflasi jangka panjang.',
      '',
      '**Prinsip dasar:** Siapkan dulu dana darurat (3–6x pengeluaran bulanan), gunakan uang dingin, dan diversifikasi sesuai profil risiko.',
      !hasGeminiKey ? '\n💡 *Ingin jawaban AI bebas untuk pertanyaan apa saja?* Tambahkan **Gemini API Key** (gratis) di menu **Pengaturan → Profil, Alokasi & AI Key**.' : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (isKnowledgeQuestion && (q.includes('dana darurat') || q.includes('emergency'))) {
    return [
      '**Dana Darurat** adalah tabungan khusus yang hanya dipakai saat kondisi mendesak (PHK, sakit, perbaikan mendadak).',
      '• **Lajang:** Idealnya 3–6x pengeluaran bulanan.',
      '• **Menikah / punya tanggungan:** Idealnya 6–12x pengeluaran bulanan.',
      '• **Tempat simpan ideal:** Rekening terpisah berbunga tinggi (seperti Kantong Bank Jago) atau Reksadana Pasar Uang yang cair cepat.',
    ].join('\n');
  }

  if (isKnowledgeQuestion && q.includes('inflasi')) {
    return '**Inflasi** adalah kenaikan harga barang dan jasa secara umum dari waktu ke waktu yang menurunkan daya beli uang. Jika inflasi 3–4%/tahun, uang yang hanya diam di tabungan biasa nilainya akan tergerus — itulah mengapa menyisihkan dana ke instrumen investasi sangat penting.';
  }

  const isToday = q.includes('hari ini') || q.includes('harian') || q.includes('today');
  const isWeek = q.includes('minggu') || q.includes('pekan') || q.includes('week');
  const active = isToday ? dayData : isWeek ? weekData : monthData;
  const periodWord = isToday ? 'hari ini' : isWeek ? 'minggu ini' : `bulan ${monthData.period.label}`;

  if (q.includes('terakhir') || q.includes('terbaru') || q.includes('barusan')) {
    const recent = active.recent_transactions.slice(0, 5);
    if (!recent.length) return `Belum ada transaksi tercatat di ${periodWord}.`;
    return [
      `5 transaksi terakhir kamu (${periodWord}):`,
      ...recent.map((t, i) => `${i + 1}. **${t.merchant}** — ${t.type === 'income' ? '+' : '-'}${rp(t.amount)} (${t.bank_source})`),
    ].join('\n');
  }

  if (q.includes('jago') || q.includes('livin') || q.includes('mandiri') || q.includes('bank')) {
    const jago = active.accounts.find((a) => a.id === 'bank_jago');
    const livin = active.accounts.find((a) => a.id === 'livin_mandiri');
    return [
      `Ringkasan rekening kamu (${periodWord}):`,
      `• **Bank Jago** — Masuk: **${rp(jago?.period_income)}** | Keluar: **${rp(jago?.period_expense)}** (${jago?.period_count || 0} transaksi)`,
      `• **Livin' by Mandiri** — Masuk: **${rp(livin?.period_income)}** | Keluar: **${rp(livin?.period_expense)}** (${livin?.period_count || 0} transaksi)`,
      `\nTotal pengeluaran gabungan ${periodWord}: **${rp(active.summary.expense)}**, pemasukan: **${rp(active.summary.income)}**.`,
    ].join('\n');
  }

  if (q.includes('alokasi') || q.includes('budget') || q.includes('anggaran') || q.includes('ke mana') || q.includes('tabung') || q.includes('invest')) {
    const lines = active.allocation.groups.map((g) => `• **${g.name}**: **${rp(g.amount)}** (${g.pct}% — target ${g.target_pct}%)`);
    const over = active.category_breakdown.filter((c) => c.period_budget > 0 && c.budget_pct >= 85);
    const alertLine =
      over.length > 0
        ? `\n⚠️ Kategori mendekati/melewati budget: ${over.map((c) => `**${c.name}** (${c.budget_pct}%)`).join(', ')}.`
        : `\n✅ Semua kategori anggaran masih berada dalam batas aman!`;
    return `Alokasi keuangan kamu untuk ${periodWord} (berbasis ${active.allocation.basis_type === 'income' ? 'pemasukan' : 'pengeluaran'} ${rp(active.allocation.basis_amount)}):\n\n${lines.join('\n')}${alertLine}`;
  }

  const matchedCat = active.category_breakdown.find(
    (c) =>
      q.includes(c.name.toLowerCase()) ||
      (c.id === 'food' && (q.includes('makan') || q.includes('kuliner'))) ||
      (c.id === 'coffee' && (q.includes('kopi') || q.includes('nongkrong') || q.includes('cafe'))) ||
      (c.id === 'transport' && (q.includes('transport') || q.includes('ojol') || q.includes('bensin'))) ||
      (c.id === 'shopping' && (q.includes('belanja') || q.includes('shopping'))) ||
      (c.id === 'bills' && (q.includes('tagihan') || q.includes('listrik') || q.includes('internet')))
  );
  if (matchedCat) {
    return [
      `Pengeluaran **${matchedCat.name}** untuk ${periodWord}:`,
      `• Total: **${rp(matchedCat.total)}** (${matchedCat.count} transaksi, ${matchedCat.share_pct}% dari total pengeluaran)`,
      matchedCat.period_budget > 0 ? `• Budget periode ini: **${rp(matchedCat.period_budget)}** (terpakai **${matchedCat.budget_pct}%**)` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (q.includes('boros') || q.includes('terbesar') || q.includes('paling banyak') || q.includes('hemat') || q.includes('saran')) {
    const top3 = active.category_breakdown.filter((c) => c.total > 0).slice(0, 3);
    const topMerch = active.top_merchants.slice(0, 3);
    return [
      `Analisis pengeluaran terbesar kamu (${periodWord}):`,
      '',
      '**Top 3 Kategori:**',
      ...(top3.length ? top3.map((c, i) => `${i + 1}. **${c.name}**: ${rp(c.total)} (${c.share_pct}%)`) : ['Belum ada pengeluaran.']),
      '',
      '**Top Merchant:**',
      ...(topMerch.length ? topMerch.map((m, i) => `${i + 1}. **${m.merchant}**: ${rp(m.total)} (${m.count}x via ${m.bank_source})`) : ['-']),
      `\n💡 Rata-rata pengeluaran harian: **${rp(active.summary.avg_daily_expense)}/hari**.`,
    ].join('\n');
  }

  const topCat = active.category_breakdown.find((c) => c.total > 0);
  return [
    `Ringkasan Keuangan **${active.period.label}**:`,
    `• Pemasukan: **${rp(active.summary.income)}**`,
    `• Pengeluaran: **${rp(active.summary.expense)}** (${active.summary.tx_count} transaksi)`,
    `• Cashflow Bersih: **${rp(active.summary.net_cashflow)}**`,
    `• Savings Rate: **${active.summary.savings_rate}%**`,
    topCat ? `• Pengeluaran terbesar: **${topCat.name}** (${rp(topCat.total)})` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

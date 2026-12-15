import { queryAll, execute, getUserSetting, getAppConfig } from './db.js';
import { getDashboardData } from './analytics.js';

function rp(amount) {
  return `Rp ${Math.round(Number(amount || 0)).toLocaleString('id-ID')}`;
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

  const [monthData, weekData, dayData] = await Promise.all([
    getDashboardData(userId, { period: 'month' }),
    getDashboardData(userId, { period: 'week' }),
    getDashboardData(userId, { period: 'day' }),
  ]);

  const geminiKey = (await getUserSetting(userId, 'gemini_api_key', '')) || (await getAppConfig('gemini_api_key', ''));
  let reply = '';

  if (geminiKey) {
    reply = await tryGeminiChat(userId, text, { dayData, weekData, monthData }, geminiKey);
  }
  if (!reply) {
    reply = buildLocalIntelligentReply(text, { dayData, weekData, monthData });
  }

  await execute('INSERT INTO ai_chat_history (user_id, role, content, created_at) VALUES (?, ?, ?, ?)', [
    userId,
    'assistant',
    reply,
    new Date().toISOString(),
  ]);
  return { reply };
}

async function tryGeminiChat(userId, userMessage, { dayData, weekData, monthData }, apiKey) {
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

    const systemPrompt = `Kamu adalah FinTrack AI, asisten keuangan pribadi bergaya ramah, ringkas, dan cerdas (bahasa Indonesia).
Gunakan HANYA data keuangan aktual pengguna berikut (dalam Rupiah):
${JSON.stringify(context)}
Jawab rapi dengan bullet point dan berikan 1 saran konkret.`;

    const contents = [
      ...recentHistory.slice(0, -1).map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      { role: 'user', parts: [{ text: userMessage }] },
    ];

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.4, maxOutputTokens: 700 },
        }),
      }
    );

    if (!res.ok) return '';
    const json = await res.json();
    return json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
  } catch {
    return '';
  }
}

function buildLocalIntelligentReply(text, { dayData, weekData, monthData }) {
  const q = text.toLowerCase();
  const isToday = q.includes('hari ini') || q.includes('harian') || q.includes('today');
  const isWeek = q.includes('minggu') || q.includes('pekan') || q.includes('week');
  const active = isToday ? dayData : isWeek ? weekData : monthData;
  const periodWord = isToday ? 'hari ini' : isWeek ? 'minggu ini' : `bulan ${monthData.period.label}`;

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

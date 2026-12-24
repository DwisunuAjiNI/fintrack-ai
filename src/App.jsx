import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutGrid,
  PieChart,
  ReceiptText,
  Sparkles,
  Settings,
  Moon,
  Sun,
  CheckCircle2,
  AlertCircle,
  Download,
  LogOut,
  Plus,
} from 'lucide-react';
import { api } from './utils/api.js';
import { t } from './utils/i18n.js';
import { toInputDate, shiftAnchorDate } from './utils/format.js';
import AuthScreen from './components/AuthScreen.jsx';
import LanguagePickerModal from './components/LanguagePickerModal.jsx';
import InstallModal from './components/InstallModal.jsx';
import DashboardView from './components/DashboardView.jsx';
import AllocationView from './components/AllocationView.jsx';
import TransactionsView from './components/TransactionsView.jsx';
import AgentView from './components/AgentView.jsx';
import SettingsView from './components/SettingsView.jsx';
import TransactionModal from './components/TransactionModal.jsx';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Ringkasan', icon: LayoutGrid },
  { id: 'allocation', label: 'Alokasi', icon: PieChart },
  { id: 'transactions', label: 'Transaksi', icon: ReceiptText },
  { id: 'agent', label: 'AI Agent', icon: Sparkles },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

export default function App() {
  const [authLoading, setAuthLoading] = useState(true);
  const [authState, setAuthState] = useState({
    authenticated: false,
    user: null,
    google_oauth_ready: false,
    redirect_uri: '',
  });

  const [tab, setTab] = useState('dashboard');
  const [period, setPeriod] = useState('month');
  const [anchorDate, setAnchorDate] = useState(toInputDate());
  const [selectedAccount, setSelectedAccount] = useState('all');

  const [dashboard, setDashboard] = useState(null);
  const [insights, setInsights] = useState([]);
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [settings, setSettings] = useState(null);

  const [syncing, setSyncing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('fintrack_theme');
    return saved === null ? true : saved === 'dark';
  });
  const [installedBanks, setInstalledBanks] = useState(null);
  const [language, setLanguage] = useState(() => localStorage.getItem('fintrack_lang') || 'id');
  const [needsLanguagePick, setNeedsLanguagePick] = useState(() => !localStorage.getItem('fintrack_lang'));

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);
  const [isInstalledPwa, setIsInstalledPwa] = useState(false);
  const [isAndroidNative, setIsAndroidNative] = useState(false);
  const [androidNotifEnabled, setAndroidNotifEnabled] = useState(true);

  // Toast
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((cur) => (cur && Date.now() - cur.id >= 3800 ? null : cur));
    }, 4200);
  }, []);

  // Theme
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('fintrack_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // Capture browser PWA install event + detect native FinTrack Android APK bridge
  useEffect(() => {
    const hasNative = Boolean(window.FinTrackAndroid);
    setIsAndroidNative(hasNative);
    const standalone =
      hasNative ||
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    setIsInstalledPwa(standalone);

    const refreshAndroidPerm = () => {
      if (window.FinTrackAndroid?.isNotificationPermissionGranted) {
        try {
          setAndroidNotifEnabled(Boolean(window.FinTrackAndroid.isNotificationPermissionGranted()));
        } catch {
          // ignore
        }
      }
      if (window.FinTrackAndroid?.getInstalledBanks) {
        try {
          const parsed = JSON.parse(window.FinTrackAndroid.getInstalledBanks());
          if (Array.isArray(parsed)) setInstalledBanks(parsed);
        } catch {
          // ignore
        }
      }
    };
    refreshAndroidPerm();
    window.addEventListener('focus', refreshAndroidPerm);
    document.addEventListener('visibilitychange', refreshAndroidPerm);

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('focus', refreshAndroidPerm);
      document.removeEventListener('visibilitychange', refreshAndroidPerm);
    };
  }, []);

  async function triggerNativeInstall() {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalledPwa(true);
      setInstallModalOpen(false);
      showToast('FinTrack AI berhasil di-install di perangkat kamu!', 'success');
    }
    setDeferredInstallPrompt(null);
  }

  const checkAuth = useCallback(async () => {
    try {
      const me = await api.getMe();
      setAuthState(me);
      return me;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const loadMetadata = useCallback(async () => {
    const [catRes, accRes, setRes] = await Promise.all([
      api.getCategories(),
      api.getAccounts(),
      api.getSettings(),
    ]);
    setCategories(catRes.categories || []);
    setAccounts(accRes.accounts || []);
    const loadedSettings = setRes.settings || {};
    setSettings(loadedSettings);
    if (loadedSettings.language && !localStorage.getItem('fintrack_lang')) {
      setLanguage(loadedSettings.language);
      localStorage.setItem('fintrack_lang', loadedSettings.language);
      setNeedsLanguagePick(false);
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    const [dashRes, insRes] = await Promise.all([
      api.getDashboard({ period, date: anchorDate, account: selectedAccount }),
      api.getInsights({ period, date: anchorDate }),
    ]);
    setDashboard(dashRes);
    setInsights(insRes.insights || []);
  }, [period, anchorDate, selectedAccount]);

  const bumpRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
    checkAuth().catch(() => {});
    loadMetadata().catch(() => {});
  }, [checkAuth, loadMetadata]);

  const handleSyncGmail = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await api.syncGmail();
      if (res.needsSetup) {
        showToast(res.message, 'info');
        setTab('settings');
      } else {
        showToast(res.message, res.ok ? 'success' : 'error');
        bumpRefresh();
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSyncing(false);
    }
  }, [bumpRefresh, showToast]);

  // Initial auth check + OAuth callback handler
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const googleSuccess = params.get('google_auth') === 'success';
    const authError = params.get('auth_error');

    if (googleSuccess || authError) {
      window.history.replaceState({}, '', '/');
    }

    checkAuth().then((me) => {
      if (authError) {
        showToast(authError, 'error');
      } else if (googleSuccess && me?.authenticated) {
        if (!localStorage.getItem('fintrack_lang')) {
          setNeedsLanguagePick(true);
        }
        showToast(`Selamat datang, ${me.user.name}!`, 'success');
      }
    });
  }, []);

  useEffect(() => {
    if (!authState.authenticated) return;
    loadMetadata().catch((e) => showToast(e.message, 'error'));
    // Automatically sync per-user webhook token into the native Android APK NotificationListenerService
    if (window.FinTrackAndroid?.syncWebhookToken) {
      api
        .getWebhookConfig()
        .then((cfg) => {
          if (cfg?.webhook_token) {
            window.FinTrackAndroid.syncWebhookToken(cfg.webhook_token);
          }
        })
        .catch(() => {});
    }
  }, [authState.authenticated, loadMetadata, showToast]);

  useEffect(() => {
    if (!authState.authenticated) return;
    loadDashboard().catch((e) => {
      if (e.status === 401) {
        setAuthState((prev) => ({ ...prev, authenticated: false, user: null }));
      } else {
        showToast(e.message, 'error');
      }
    });
  }, [authState.authenticated, loadDashboard, refreshKey, showToast]);

  async function handleDemoLogin() {
    await api.loginDemo();
    await checkAuth();
    showToast('Masuk ke Mode Demo! Semua data terisolasi khusus untuk sesi kamu.', 'success');
  }

  async function handleLanguageChange(nextLang, fromOnboarding = false) {
    setLanguage(nextLang);
    localStorage.setItem('fintrack_lang', nextLang);
    if (fromOnboarding) setNeedsLanguagePick(false);
    try {
      await api.updateSettings({ language: nextLang });
    } catch {
      // ignore if offline
    }
    showToast(
      nextLang === 'en' ? 'Language switched to English.' : 'Bahasa diubah ke Bahasa Indonesia.',
      'success'
    );
  }

  async function handleLogout() {
    await api.logout();
    localStorage.removeItem('fintrack_lang');
    setNeedsLanguagePick(true);
    setDashboard(null);
    setAuthState((prev) => ({ ...prev, authenticated: false, user: null }));
    showToast(language === 'en' ? 'Signed out.' : 'Kamu sudah keluar dari akun.', 'info');
  }

  async function handleRunDemo() {
    setSyncing(true);
    try {
      const res = await api.syncDemo();
      showToast(res.message, 'success');
      bumpRefresh();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSyncing(false);
    }
  }

  async function handleSaveTx(payload) {
    if (payload.id) {
      await api.updateTransaction(payload.id, payload);
      showToast(
        payload.learn_rule
          ? 'Transaksi diperbarui & AI Agent sudah mempelajari pola merchant ini!'
          : 'Transaksi berhasil diperbarui.',
        'success'
      );
    } else {
      await api.createTransaction(payload);
      showToast('Transaksi berhasil dicatat.', 'success');
    }
    bumpRefresh();
  }

  async function handleDeleteTx(id) {
    await api.deleteTransaction(id);
    showToast('Transaksi dihapus.', 'info');
    bumpRefresh();
  }

  async function handleUpdateCategoryBudget(catId, payload) {
    await api.updateCategory(catId, payload);
    showToast('Budget kategori diperbarui.', 'success');
    bumpRefresh();
  }

  async function handleUpdateMonthlyLimit(limitValue) {
    await api.updateSettings({ monthly_spending_limit: String(limitValue) });
    showToast(
      limitValue > 0
        ? `Batas penggunaan dana bulanan diatur ke Rp ${Number(limitValue).toLocaleString('id-ID')}.`
        : 'Batas dana bulanan dinonaktifkan.',
      'success'
    );
    bumpRefresh();
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 animate-pulse">
          <img src="/icon.svg" alt="FinTrack" className="w-14 h-14 rounded-[16px]" />
          <span className="text-[13px] font-semibold opacity-60">Memuat FinTrack...</span>
        </div>
      </div>
    );
  }

  if (!authState.authenticated) {
    return (
      <>
        <AuthScreen
          googleOAuthReady={authState.google_oauth_ready}
          redirectUri={authState.redirect_uri}
          onDemoLogin={handleDemoLogin}
          onOAuthConfigured={checkAuth}
          onOpenInstall={() => setInstallModalOpen(true)}
          onToast={showToast}
        />
        <InstallModal
          open={installModalOpen}
          deferredPrompt={deferredInstallPrompt}
          onInstallPrompt={triggerNativeInstall}
          onClose={() => setInstallModalOpen(false)}
        />
        {toast && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-full shadow-2xl border flex items-center gap-2.5 text-[13px] font-semibold max-w-[92vw] animate-ios-in bg-[#1C1C1E] text-white border-white/10">
            {toast.type === 'error' ? (
              <AlertCircle size={16} className="text-[#FF453A] shrink-0" />
            ) : (
              <CheckCircle2 size={16} className="text-[#30D158] shrink-0" />
            )}
            <span className="truncate">{toast.message}</span>
          </div>
        )}
      </>
    );
  }

  if (needsLanguagePick) {
    return (
      <LanguagePickerModal
        initialLang={language}
        onSelect={(chosen) => handleLanguageChange(chosen, true)}
      />
    );
  }

  const user = authState.user;
  const gmailConfigured = Boolean(
    user?.google_connected || (settings?.gmail_email && settings?.gmail_app_password_configured)
  );
  const geminiConfigured = Boolean(settings?.gemini_api_key_configured);
  const translatedNav = NAV_ITEMS.map((item) => ({
    ...item,
    label: t(language, `nav_${item.id}`),
  }));
  const pageTitle = translatedNav.find((n) => n.id === tab)?.label || t(language, 'nav_dashboard');

  return (
    <div className="min-h-screen flex flex-col lg:flex-row relative">
      <div className="liquid-ambient" />
      {/* Desktop Floating Apple Liquid Glass Sidebar (Image 8 Control Center layout) */}
      <aside
        className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:top-4 lg:bottom-4 lg:left-4 rounded-[30px] border ios-glass z-30 overflow-hidden"
        style={{ borderColor: 'var(--ios-border)' }}
      >
        <div className="p-5 flex items-center gap-3">
          <img src="/icon.svg" alt="FinTrack" className="w-10 h-10 rounded-[12px] shadow-sm" />
          <div className="text-[18px] font-extrabold tracking-tight leading-none">FinTrack</div>
        </div>

        <nav className="flex-1 px-3 py-2">
          <div className="relative flex flex-col gap-1">
            {/* Smooth Vertical Sliding Liquid Glass Pill (Image 4) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 right-0 h-11 rounded-full liquid-btn-primary"
              style={{
                transform: `translateY(${Math.max(0, NAV_ITEMS.findIndex((n) => n.id === tab)) * 48}px)`,
                transition: 'transform 360ms cubic-bezier(0.32, 0.72, 0, 1)',
              }}
            />
            {translatedNav.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`relative z-10 w-full h-11 px-3.5 rounded-full flex items-center gap-3 text-[14px] font-semibold transition-colors duration-200 ${
                    active ? 'text-white' : 'hover:bg-white/[0.12]'
                  }`}
                >
                  <Icon size={18} strokeWidth={active ? 2.4 : 2} />
                  <span>{item.label}</span>
                  {item.id === 'agent' && (
                    <span
                      className={`ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                        active ? 'bg-white/25 text-white' : 'bg-[#A88DFC]/20 text-[#7C5CFA] dark:text-[#C4B0FF]'
                      }`}
                    >
                      AI
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Bottom User Profile + Install + Theme */}
        <div className="p-3.5 space-y-2 border-t" style={{ borderColor: 'var(--ios-separator)' }}>
          {!isInstalledPwa && (
            <button
              onClick={() => setInstallModalOpen(true)}
              className="w-full py-2 px-3 rounded-xl text-[12px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/15 flex items-center justify-center gap-2 ios-press"
            >
              <Download size={14} /> Install Aplikasi
            </button>
          )}

          <div
            className="p-2.5 rounded-2xl border flex items-center gap-2.5"
            style={{ backgroundColor: 'var(--ios-card-secondary)', borderColor: 'var(--ios-border)' }}
          >
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt={user.name} className="w-8 h-8 rounded-full object-cover shrink-0" />
            ) : (
              <div className="w-8 h-8 rounded-full bg-blue-500 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {(user?.name || 'U').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-bold truncate">{user?.name}</div>
              <div className="text-[10px] truncate" style={{ color: 'var(--ios-text-tertiary)' }}>
                {user?.email}
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg hover:bg-red-500/10 text-neutral-400 hover:text-red-500"
              title="Keluar"
            >
              <LogOut size={14} />
            </button>
          </div>

          <button
            onClick={() => setDarkMode(!darkMode)}
            className="w-full py-1.5 px-3 rounded-xl text-[12px] font-semibold flex items-center justify-center gap-2 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            {darkMode ? <Sun size={14} /> : <Moon size={14} />}
            {darkMode ? t(language, 'light_mode') : t(language, 'dark_mode')}
          </button>
        </div>
      </aside>

      {/* Main Content Area (Floating layout with sidebar offset) */}
      <div className="flex-1 lg:pl-[284px] flex flex-col min-h-screen pb-28 lg:pb-10">
        {/* Floating Translucent Liquid Glass Top Bar (Hidden on mobile Dashboard since Hero has its own top bar) */}
        <header
          className={`${tab === 'dashboard' ? 'hidden lg:flex' : 'flex'} sticky top-2.5 sm:top-3 z-20 mx-3 sm:mx-6 mt-2.5 sm:mt-3 px-4 sm:px-6 py-2.5 sm:py-3 rounded-full border ios-glass items-center justify-between`}
          style={{ borderColor: 'var(--ios-border)' }}
        >
          <div className="flex items-center gap-2.5">
            <img src="/icon.svg" alt="FinTrack AI" className="lg:hidden w-7 h-7 rounded-[8px]" />
            <h1 className="text-[17px] sm:text-[22px] font-extrabold tracking-tight leading-tight">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-2">
            {!isInstalledPwa && (
              <button
                onClick={() => setInstallModalOpen(true)}
                className="lg:hidden px-3 py-1.5 rounded-full text-[11px] font-semibold liquid-btn-glass flex items-center gap-1"
              >
                <Download size={12} /> Install
              </button>
            )}
            <button
              onClick={() => setTab('agent')}
              className={`lg:hidden w-9 h-9 rounded-full flex items-center justify-center ios-press ${
                tab === 'agent' ? 'liquid-btn-primary text-white' : 'liquid-btn-glass text-[#8E75FF]'
              }`}
              aria-label="AI Agent"
              title="AI Agent"
            >
              <Sparkles size={16} />
            </button>
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="lg:hidden w-9 h-9 rounded-full flex items-center justify-center liquid-btn-glass ios-press"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        {/* Demo Mode Upgrade Banner */}
        {user?.is_demo_user && (
          <div className="px-4 sm:px-7 pt-4 max-w-[1380px] w-full mx-auto">
            <div
              className="px-4 py-2.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-[12px]"
              style={{ backgroundColor: 'rgba(0, 122, 255, 0.08)', borderColor: 'rgba(0, 122, 255, 0.2)' }}
            >
              <span>
                Kamu sedang mencoba <strong>Mode Demo</strong>. Sign in dengan Google untuk auto-track Gmail aslimu!
              </span>
              <button
                onClick={() => {
                  if (authState.google_oauth_ready) {
                    window.location.href = '/api/auth/google/start';
                  } else {
                    handleLogout();
                  }
                }}
                className="px-3 py-1 rounded-full bg-[#007AFF] text-white font-semibold text-[11px] ios-press"
              >
                Sign in with Google
              </button>
            </div>
          </div>
        )}

        {/* Page Body */}
        <main className="flex-1 px-4 sm:px-7 py-5 max-w-[1380px] w-full mx-auto">
          {tab === 'dashboard' && (
            <DashboardView
              user={user}
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode(!darkMode)}
              dashboard={dashboard}
              insights={insights}
              installedBanks={installedBanks}
              language={language}
              period={period}
              onPeriodChange={setPeriod}
              onShiftDate={(dir) => setAnchorDate((cur) => shiftAnchorDate(cur, period, dir))}
              onResetToday={() => setAnchorDate(toInputDate())}
              selectedAccount={selectedAccount}
              onSelectAccount={setSelectedAccount}
              syncing={syncing}
              gmailConfigured={gmailConfigured}
              onSyncGmail={handleSyncGmail}
              onRunDemo={handleRunDemo}
              onOpenNewTx={() => {
                setEditingTx(null);
                setTxModalOpen(true);
              }}
              onSelectTx={(tx) => {
                setEditingTx(tx);
                setTxModalOpen(true);
              }}
              onUpdateMonthlyLimit={handleUpdateMonthlyLimit}
              onNavigate={setTab}
            />
          )}

          {tab === 'allocation' && (
            <AllocationView
              dashboard={dashboard}
              language={language}
              period={period}
              onPeriodChange={setPeriod}
              onShiftDate={(dir) => setAnchorDate((cur) => shiftAnchorDate(cur, period, dir))}
              onResetToday={() => setAnchorDate(toInputDate())}
              onUpdateCategoryBudget={handleUpdateCategoryBudget}
              onSelectTx={(tx) => {
                setEditingTx(tx);
                setTxModalOpen(true);
              }}
            />
          )}

          {tab === 'transactions' && (
            <TransactionsView
              categories={categories}
              accounts={accounts}
              refreshKey={refreshKey}
              onOpenNewTx={() => {
                setEditingTx(null);
                setTxModalOpen(true);
              }}
              onSelectTx={(tx) => {
                setEditingTx(tx);
                setTxModalOpen(true);
              }}
            />
          )}

          {tab === 'agent' && (
            <AgentView
              gmailConfigured={gmailConfigured}
              geminiConfigured={geminiConfigured}
              syncing={syncing}
              onSyncGmail={handleSyncGmail}
              onRunDemo={handleRunDemo}
              onDataChanged={bumpRefresh}
              onToast={showToast}
            />
          )}

          {tab === 'settings' && (
            <SettingsView
              user={user}
              googleOAuthReady={authState.google_oauth_ready}
              settings={settings}
              accounts={accounts}
              darkMode={darkMode}
              language={language}
              onLanguageChange={(l) => handleLanguageChange(l, false)}
              onToggleDarkMode={() => setDarkMode(!darkMode)}
              onSettingsSaved={async () => {
                await checkAuth();
                await loadMetadata();
                bumpRefresh();
              }}
              onSyncGmail={handleSyncGmail}
              onDataChanged={bumpRefresh}
              onLogout={handleLogout}
              onOpenInstall={() => setInstallModalOpen(true)}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation with Elevated Center Purple + FAB (Image 1 reference) */}
      <nav className="lg:hidden fixed bottom-3 inset-x-3.5 z-30 flex justify-center pointer-events-none pb-[env(safe-area-inset-bottom)]">
        <div className="liquid-pill-nav pointer-events-auto rounded-[28px] px-2 py-1.5 grid grid-cols-5 items-center max-w-md w-full">
          {[
            translatedNav[0], // Ringkasan
            translatedNav[1], // Alokasi
            null,             // Center + Catat FAB
            translatedNav[2], // Transaksi
            translatedNav[4], // Pengaturan
          ].map((item, idx) => {
            if (!item) {
              return (
                <div key="fab-add" className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTx(null);
                      setTxModalOpen(true);
                    }}
                    aria-label={t(language, 'add_tx')}
                    className="w-[50px] h-[50px] -mt-6 rounded-full liquid-btn-primary text-white flex items-center justify-center shadow-xl ios-press ring-4 ring-white/40 dark:ring-[#0A1024]/70"
                  >
                    <Plus size={24} strokeWidth={2.6} />
                  </button>
                </div>
              );
            }
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition-all ios-press ${
                  active ? 'text-[#7C5CFA] dark:text-[#C4B0FF]' : 'opacity-65 hover:opacity-100'
                }`}
              >
                <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[10.5px] font-bold mt-0.5 leading-none truncate max-w-[64px]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <TransactionModal
        open={txModalOpen}
        transaction={editingTx}
        categories={categories}
        accounts={accounts}
        onClose={() => setTxModalOpen(false)}
        onSave={handleSaveTx}
        onDelete={handleDeleteTx}
      />

      <InstallModal
        open={installModalOpen}
        deferredPrompt={deferredInstallPrompt}
        onInstallPrompt={triggerNativeInstall}
        onClose={() => setInstallModalOpen(false)}
      />

      {/* iOS Dynamic Island Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-full shadow-2xl border flex items-center gap-2.5 text-[13px] font-semibold max-w-[92vw] animate-ios-in bg-[#1C1C1E] text-white border-white/10">
          {toast.type === 'error' ? (
            <AlertCircle size={16} className="text-[#FF453A] shrink-0" />
          ) : (
            <CheckCircle2 size={16} className="text-[#30D158] shrink-0" />
          )}
          <span className="truncate">{toast.message}</span>
        </div>
      )}
    </div>
  );
}

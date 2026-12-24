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
} from 'lucide-react';
import { api } from './utils/api.js';
import { toInputDate, shiftAnchorDate } from './utils/format.js';
import AuthScreen from './components/AuthScreen.jsx';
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
    setSettings(setRes.settings || {});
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
        showToast(`Selamat datang, ${me.user.name}! FinTrack AI siap melacak keuanganmu.`, 'success');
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

  async function handleLogout() {
    await api.logout();
    setDashboard(null);
    setAuthState((prev) => ({ ...prev, authenticated: false, user: null }));
    showToast('Kamu sudah keluar dari akun.', 'info');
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

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 animate-pulse">
          <img src="/icon.svg" alt="FinTrack AI" className="w-14 h-14 rounded-[16px]" />
          <span className="text-[13px] font-semibold opacity-60">Memuat FinTrack AI...</span>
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

  const user = authState.user;
  const gmailConfigured = Boolean(
    user?.google_connected || (settings?.gmail_email && settings?.gmail_app_password_configured)
  );
  const geminiConfigured = Boolean(settings?.gemini_api_key_configured);
  const pageTitle = NAV_ITEMS.find((n) => n.id === tab)?.label || 'Ringkasan';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row relative">
      <div className="liquid-ambient" />
      {/* Desktop Floating Apple Liquid Glass Sidebar (Image 8 Control Center layout) */}
      <aside
        className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:top-4 lg:bottom-4 lg:left-4 rounded-[30px] border ios-glass z-30 overflow-hidden"
        style={{ borderColor: 'var(--ios-border)' }}
      >
        <div className="p-5 flex items-center gap-3">
          <img src="/icon.svg" alt="FinTrack AI" className="w-10 h-10 rounded-[12px] shadow-sm" />
          <div>
            <div className="text-[17px] font-extrabold tracking-tight leading-none">FinTrack AI</div>
            <div className="text-[11px] font-medium mt-1" style={{ color: 'var(--ios-text-tertiary)' }}>
              Jago &amp; Livin&apos; Agent
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`w-full px-3.5 py-2.5 rounded-full flex items-center gap-3 text-[14px] font-semibold transition-all ios-press ${
                  active
                    ? 'liquid-btn-primary text-white'
                    : 'hover:bg-white/[0.08]'
                }`}
              >
                <Icon size={18} strokeWidth={active ? 2.4 : 2} />
                <span>{item.label}</span>
                {item.id === 'agent' && (
                  <span
                    className={`ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                      active ? 'bg-white/20 text-white' : 'bg-indigo-500/15 text-indigo-500'
                    }`}
                  >
                    AI
                  </span>
                )}
              </button>
            );
          })}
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
            {darkMode ? 'Mode Terang' : 'Mode Gelap'}
          </button>
        </div>
      </aside>

      {/* Main Content Area (Floating layout with sidebar offset) */}
      <div className="flex-1 lg:pl-[284px] flex flex-col min-h-screen pb-24 lg:pb-10">
        {/* Floating Translucent Liquid Glass Top Bar (Image 8) */}
        <header
          className="sticky top-3 z-20 mx-3 sm:mx-6 mt-3 px-4 sm:px-6 py-3 rounded-full border ios-glass flex items-center justify-between"
          style={{ borderColor: 'var(--ios-border)' }}
        >
          <div className="flex items-center gap-2.5">
            <img src="/icon.svg" alt="FinTrack AI" className="lg:hidden w-8 h-8 rounded-[9px]" />
            <h1 className="text-[20px] sm:text-[22px] font-extrabold tracking-tight leading-tight">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-2">
            {!isInstalledPwa && (
              <button
                onClick={() => setInstallModalOpen(true)}
                className="lg:hidden px-3 py-1.5 rounded-full text-[11px] font-semibold bg-blue-500/12 text-blue-600 dark:text-blue-400 flex items-center gap-1"
              >
                <Download size={12} /> Install
              </button>
            )}
            <span
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border"
              style={{ backgroundColor: 'var(--ios-card)', borderColor: 'var(--ios-border)' }}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${gmailConfigured ? 'bg-[#34C759]' : 'bg-amber-400'}`} />
              {gmailConfigured ? 'Gmail Auto-Tracker ON' : user?.is_demo_user ? 'Mode Demo' : 'Gmail Belum Terhubung'}
            </span>
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="lg:hidden w-9 h-9 rounded-full flex items-center justify-center border ios-press"
              style={{ backgroundColor: 'var(--ios-card)', borderColor: 'var(--ios-border)' }}
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        {/* Native Android Notification Permission Prompt Banner */}
        {isAndroidNative && !androidNotifEnabled && (
          <div className="px-4 sm:px-7 pt-4 max-w-[1380px] w-full mx-auto">
            <div
              className="px-4 py-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2.5 text-[12px]"
              style={{ backgroundColor: 'rgba(52, 199, 89, 0.1)', borderColor: 'rgba(52, 199, 89, 0.3)' }}
            >
              <span>
                <strong>Aktifkan Pembaca Notifikasi Bank</strong> agar uang masuk &amp; keluar <strong>Livin&apos;</strong> &amp;{' '}
                <strong>Bank Jago</strong> tercatat 100% otomatis real-time!
              </span>
              <button
                onClick={() => window.FinTrackAndroid?.openNotificationSettings?.()}
                className="px-3.5 py-1.5 rounded-full bg-[#34C759] text-white font-bold text-[11px] ios-press"
              >
                Aktifkan Sekarang
              </button>
            </div>
          </div>
        )}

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
              dashboard={dashboard}
              insights={insights}
              installedBanks={installedBanks}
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
              onNavigate={setTab}
            />
          )}

          {tab === 'allocation' && (
            <AllocationView
              dashboard={dashboard}
              period={period}
              onPeriodChange={setPeriod}
              onShiftDate={(dir) => setAnchorDate((cur) => shiftAnchorDate(cur, period, dir))}
              onResetToday={() => setAnchorDate(toInputDate())}
              onUpdateCategoryBudget={handleUpdateCategoryBudget}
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

      {/* Mobile Apple Liquid Glass Floating Pill Tab Bar (Images 5-6) */}
      <nav className="lg:hidden fixed bottom-3.5 inset-x-4 z-30 flex justify-center pointer-events-none">
        <div className="liquid-pill-nav pointer-events-auto rounded-full px-2 py-1.5 flex items-center gap-1 max-w-md w-full justify-between">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex items-center justify-center gap-1.5 rounded-full transition-all ios-press ${
                  active
                    ? 'bg-white text-[#141418] px-3.5 py-2.5 shadow-md'
                    : 'px-3 py-2.5 opacity-70 hover:opacity-100'
                }`}
              >
                <Icon size={18} strokeWidth={active ? 2.4 : 1.9} />
                {active && <span className="text-[11px] font-bold">{item.label}</span>}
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

import { lazy, Suspense, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { ThemeProvider } from './contexts/ThemeContext';
import LoginScreen from './components/LoginScreen';
import SidebarLayout from './components/SidebarLayout';
import DashboardModule from './modules/DashboardModule';

const AddLendingModule = lazy(() => import('./modules/AddLendingModule'));
const ActiveBorrowersModule = lazy(() => import('./modules/ActiveBorrowersModule'));
const SettlementModule = lazy(() => import('./modules/SettlementModule'));
const RevenueModule = lazy(() => import('./modules/RevenueModule'));
const SettingsModule = lazy(() => import('./modules/SettingsModule'));
const AdminApprovalsModule = lazy(() => import('./modules/AdminApprovalsModule'));
import { calculateLoanMetrics } from './utils/interest';
import {
  addBorrower,
  addRevenueLog,
  deleteBorrower,
  deleteInterestPayment,
  deleteRegistrationRequest,
  deleteRevenueLog,
  getLenderProfile,
  recordInterestPayment,
  saveLenderProfile,
  settleAndDeleteBorrower,
  subscribeBorrowers,
  subscribeRegistrationRequests,
  subscribeRevenueLogs,
  updateBorrower,
  updateRegistrationStatus,
} from './services/dataService';

const ADMIN_TABS = ['approvals', 'settings'];
const USER_TABS = ['dashboard', 'new-lending', 'borrowers', 'settlement', 'revenue', 'settings'];

function getSavedTab(isAdmin, uid) {
  const validTabs = isAdmin ? ADMIN_TABS : USER_TABS;
  const fallback = isAdmin ? 'approvals' : 'dashboard';
  if (typeof window === 'undefined') return fallback;

  const hashTab = window.location.hash.replace('#', '').trim();
  if (validTabs.includes(hashTab)) return hashTab;

  try {
    const stored = localStorage.getItem(`bondly_active_tab_${uid || 'default'}`);
    if (stored && validTabs.includes(stored)) return stored;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function AuthenticatedApp() {
  const { user, isAdmin, isDemo } = useAuth();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState(() => getSavedTab(isAdmin, user?.uid));

  useEffect(() => {
    const validTabs = isAdmin ? ADMIN_TABS : USER_TABS;
    setActiveTab((prev) => (validTabs.includes(prev) ? prev : getSavedTab(isAdmin, user?.uid)));
  }, [isAdmin, user?.uid]);

  useEffect(() => {
    if (!activeTab) return;
    try {
      localStorage.setItem(`bondly_active_tab_${user?.uid || 'default'}`, activeTab);
    } catch {
      // ignore storage errors
    }
    if (typeof window !== 'undefined' && window.location.hash !== `#${activeTab}`) {
      window.history.replaceState(null, '', `#${activeTab}`);
    }
  }, [activeTab, user?.uid]);

  useEffect(() => {
    const onHashChange = () => {
      const validTabs = isAdmin ? ADMIN_TABS : USER_TABS;
      const hashTab = window.location.hash.replace('#', '').trim();
      if (validTabs.includes(hashTab)) {
        setActiveTab(hashTab);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [isAdmin]);
  const [searchQuery, setSearchQuery] = useState('');
  const [borrowers, setBorrowers] = useState([]);
  const [revenueLogs, setRevenueLogs] = useState([]);
  const [regRequests, setRegRequests] = useState([]);
  const [lenderProfile, setLenderProfile] = useState({
    financeName: 'Bondly',
    ownerName: user?.displayName || 'Sellan',
    phone: '',
    address: '',
    defaultInterestRate: 2,
    signatureBase64: '',
  });
  const [settlementTargetId, setSettlementTargetId] = useState(null);

  useEffect(() => {
    if (!user) return;

    getLenderProfile(isDemo, user.uid)
      .then((profile) => {
        if (profile) {
          setLenderProfile({
            ...profile,
            ownerName:
              profile.ownerName ||
              user.displayName ||
              'Sellan',
          });
        }
      })
      .catch((err) => toast.error(err?.message || 'Failed to load profile'));

    const unsubBorrowers = !isAdmin
      ? subscribeBorrowers(isDemo, setBorrowers, (err) =>
          toast.error(err?.message || 'Firestore sync error (borrowers)')
        )
      : null;
    const unsubRevenue = !isAdmin
      ? subscribeRevenueLogs(isDemo, setRevenueLogs, (err) =>
          toast.error(err?.message || 'Firestore sync error (revenue)')
        )
      : null;
    const unsubRegs = isAdmin
      ? subscribeRegistrationRequests(isDemo, setRegRequests, (err) =>
          toast.error(err?.message || 'Firestore sync error (approvals)')
        )
      : null;

    return () => {
      unsubBorrowers?.();
      unsubRevenue?.();
      unsubRegs?.();
    };
  }, [user, isAdmin, isDemo]);

  const pendingApprovalsCount = regRequests.filter((r) => r.status === 'pending').length;

  const handleApprovalDecision = async (req, status) => {
    try {
      await updateRegistrationStatus(isDemo, req.id || req.uid, status);
      toast.success(`${req.name} marked as ${status.toUpperCase()}`);
    } catch (err) {
      toast.error(err?.message || 'Failed to update approval status');
      throw err;
    }
  };

  const enrichedForNotif = borrowers.map((b) => ({
    borrower: b,
    metrics: calculateLoanMetrics(b),
  }));

  const reminders = enrichedForNotif
    .filter(({ metrics }) => metrics.hasAlert)
    .sort((a, b) => {
      if (a.metrics.isOverdue !== b.metrics.isOverdue) {
        return a.metrics.isOverdue ? -1 : 1;
      }
      const da = a.metrics.daysUntilDue ?? 9999;
      const db = b.metrics.daysUntilDue ?? 9999;
      return da - db;
    });

  const upcomingDues = enrichedForNotif
    .filter(({ metrics }) => !metrics.hasAlert && metrics.isUpcoming)
    .sort((a, b) => (a.metrics.daysUntilDue ?? 9999) - (b.metrics.daysUntilDue ?? 9999));

  const alertCount = reminders.length;

  useEffect(() => {
    if (isAdmin || reminders.length === 0) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const todayKey = new Date().toISOString().split('T')[0];
    reminders.forEach(({ borrower, metrics }) => {
      const notifKey = `bondly_notif_${borrower.id}_${todayKey}`;
      try {
        if (sessionStorage.getItem(notifKey)) return;
        sessionStorage.setItem(notifKey, '1');
        new Notification(`Bondly Reminder • ${borrower.name}`, {
          body: `${metrics.reminderMessage}${
            metrics.nextDueDateFormatted ? ` (${metrics.nextDueDateFormatted})` : ''
          }`,
          icon: '/icon-192.png',
        });
      } catch {
        // ignore notification errors on restricted webviews
      }
    });
  }, [isAdmin, reminders.length]);

  const handleSelectReminder = (borrower) => {
    setSearchQuery(borrower.bondNo || borrower.name || '');
    setActiveTab('borrowers');
  };

  const handleDeleteRegistration = async (req) => {
    try {
      await deleteRegistrationRequest(isDemo, req.id || req.uid);
      toast.success(`Removed ${req.name} from access list`);
    } catch (err) {
      toast.error(err?.message || 'Failed to delete user record');
      throw err;
    }
  };

  const handleSelectForSettlement = (borrowerId) => {
    setSettlementTargetId(borrowerId);
    setActiveTab('settlement');
  };

  const handleAddBorrower = async (data) => {
    try {
      const created = await addBorrower(isDemo, data);
      toast.success(`Bond ${created.bondNo} created for ${created.name}`);
      return created;
    } catch (err) {
      toast.error(err?.message || 'Failed to add borrower');
      throw err;
    }
  };

  const handleUpdateBorrower = async (id, fields) => {
    try {
      await updateBorrower(isDemo, id, fields);
      toast.success('Borrower details updated');
    } catch (err) {
      toast.error(err?.message || 'Failed to update borrower');
      throw err;
    }
  };

  const handleDeleteBorrower = async (borrower) => {
    try {
      await deleteBorrower(isDemo, borrower.id);
      toast.success(`Deleted ${borrower.name}'s record`);
    } catch (err) {
      toast.error(err?.message || 'Failed to delete borrower');
      throw err;
    }
  };

  const handleRecordInterest = async (borrower, amount, date, note) => {
    try {
      await recordInterestPayment(isDemo, borrower, amount, date, note);
      toast.success(`Recorded ₹${amount} interest from ${borrower.name}`);
    } catch (err) {
      toast.error(err?.message || 'Failed to record interest payment');
      throw err;
    }
  };

  const handleDeleteInterestPayment = async (borrower, paymentId) => {
    try {
      await deleteInterestPayment(isDemo, borrower, paymentId);
      toast.success('Payment entry removed');
    } catch (err) {
      toast.error(err?.message || 'Failed to remove payment entry');
      throw err;
    }
  };

  const handleSettleAndDelete = async (borrower, finalInterest, date) => {
    try {
      await settleAndDeleteBorrower(isDemo, borrower, finalInterest, date);
      toast.success(`Settled & closed ${borrower.name}'s account`);
    } catch (err) {
      toast.error(err?.message || 'Failed to settle and delete record');
      throw err;
    }
  };

  const handleAddRevenueLog = async (logData) => {
    try {
      await addRevenueLog(isDemo, logData);
      toast.success('Revenue entry added');
    } catch (err) {
      toast.error(err?.message || 'Failed to add revenue entry');
      throw err;
    }
  };

  const handleDeleteRevenueLog = async (logId) => {
    try {
      await deleteRevenueLog(isDemo, logId);
      toast.success('Revenue entry deleted');
    } catch (err) {
      toast.error(err?.message || 'Failed to delete revenue entry');
      throw err;
    }
  };

  const handleSaveProfile = async (updated) => {
    try {
      await saveLenderProfile(isDemo, user.uid, updated);
      setLenderProfile(updated);
      toast.success('Lender profile & signature saved');
    } catch (err) {
      toast.error(err?.message || 'Failed to save profile');
      throw err;
    }
  };

  return (
    <SidebarLayout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      lenderProfile={lenderProfile}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      alertCount={alertCount}
      reminders={reminders}
      upcomingDues={upcomingDues}
      onSelectReminder={handleSelectReminder}
      pendingApprovalsCount={pendingApprovalsCount}
    >
      <Suspense
        fallback={
          <div className="bg-white rounded-2xl border border-stone-200/80 p-10 text-center text-sm text-stone-500">
            Loading module...
          </div>
        }
      >
        {activeTab === 'dashboard' && (
        <DashboardModule
          borrowers={borrowers}
          revenueLogs={revenueLogs}
          lenderProfile={lenderProfile}
          onNavigate={setActiveTab}
          onSelectForSettlement={handleSelectForSettlement}
        />
      )}

      {activeTab === 'new-lending' && (
        <AddLendingModule
          lenderProfile={lenderProfile}
          onAddBorrower={handleAddBorrower}
        />
      )}

      {activeTab === 'borrowers' && (
        <ActiveBorrowersModule
          borrowers={borrowers}
          lenderProfile={lenderProfile}
          initialSearch={searchQuery}
          onRecordInterest={handleRecordInterest}
          onDeleteInterestPayment={handleDeleteInterestPayment}
          onUpdateBorrower={handleUpdateBorrower}
          onDeleteBorrower={handleDeleteBorrower}
          onSelectForSettlement={handleSelectForSettlement}
        />
      )}

      {activeTab === 'settlement' && (
        <SettlementModule
          borrowers={borrowers}
          selectedBorrowerId={settlementTargetId}
          onSelectBorrowerId={setSettlementTargetId}
          lenderProfile={lenderProfile}
          onSettleAndDelete={handleSettleAndDelete}
        />
      )}

      {activeTab === 'revenue' && (
        <RevenueModule
          borrowers={borrowers}
          revenueLogs={revenueLogs}
          onAddRevenueLog={handleAddRevenueLog}
          onDeleteRevenueLog={handleDeleteRevenueLog}
        />
      )}

      {activeTab === 'approvals' && isAdmin && (
        <AdminApprovalsModule
          requests={regRequests}
          onDecision={handleApprovalDecision}
          onDelete={handleDeleteRegistration}
        />
      )}

      {activeTab === 'settings' && (
        <SettingsModule
          lenderProfile={lenderProfile}
          onSaveProfile={handleSaveProfile}
        />
      )}
      </Suspense>
    </SidebarLayout>
  );
}

function AppGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8f7f3] flex items-center justify-center">
        <div className="text-sm font-medium text-stone-500 animate-pulse">
          Loading Bondly...
        </div>
      </div>
    );
  }

  return user ? <AuthenticatedApp /> : <LoginScreen />;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <AppGate />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

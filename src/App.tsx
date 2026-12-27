import { useEffect, useRef, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { ChatDrawer } from './components/chat/ChatDrawer';
import { HrAnalyticsDrawer } from './components/dashboard/HrAnalyticsDrawer';
import { CreateCompanyModal } from './components/modals/CreateCompanyModal';
import { PermissionsModal } from './components/modals/PermissionsModal';
import { EmployeeProfileModal } from './components/profile/EmployeeProfileModal';
import { AcademyPage } from './pages/AcademyPage';
import { AiHubPage } from './pages/AiHubPage';
import { AttendancePage } from './pages/AttendancePage';
import { DashboardPage } from './pages/DashboardPage';
import { ImportCenterPage } from './pages/ImportCenterPage';
import { LoginPage } from './pages/LoginPage';
import { MessagesPage } from './pages/MessagesPage';
import { NewsEventsPage } from './pages/NewsEventsPage';
import { OrgChartPage } from './pages/OrgChartPage';
import { PortfolioPage } from './pages/PortfolioPage';
import { ProfilePage } from './pages/ProfilePage';
import { authService } from './services/authService';
import { calendarService } from './services/calendarService';
import { chatService } from './services/chatService';
import { dataStore } from './services/dataStore';
import { canManageOrgStructure, canViewHrAnalytics } from './utils/permissions';
import { onStorageError } from './utils/storage';
import type {
  CompanyId,
  DrugType,
  NewsEvent,
  PortalDatabase,
  RouteId,
  UserRole,
  UserSession,
} from './types';

const VALID_ROUTES: RouteId[] = [
  'dashboard',
  'portfolio',
  'org-chart',
  'news',
  'academy',
  'attendance',
  'messages',
  'import',
  'ai-hub',
  'profile',
];

function readHashRoute(): RouteId {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  return VALID_ROUTES.includes(raw as RouteId) ? (raw as RouteId) : 'dashboard';
}

export function App() {
  const [db, setDb] = useState<PortalDatabase>(() => dataStore.getState());
  const [session, setSession] = useState<UserSession | null>(() => authService.getSession());
  const [route, setRoute] = useState<RouteId>(() => readHashRoute());

  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [chatInitialThreadId, setChatInitialThreadId] = useState<string | null>(null);
  const [chatInitialDraft, setChatInitialDraft] = useState<string | null>(null);
  const [hrDrawerOpen, setHrDrawerOpen] = useState(false);
  const [orgAnalyticsSignal, setOrgAnalyticsSignal] = useState(0);
  const [editMembershipsReq, setEditMembershipsReq] = useState<{
    employeeId: string;
    nonce: number;
  } | null>(null);
  const [createCompanyOpen, setCreateCompanyOpen] = useState(false);
  const [permissionsOpen, setPermissionsOpen] = useState(false);
  const [portfolioTypeFilter, setPortfolioTypeFilter] = useState<DrugType | 'all'>('all');
  const [portfolioExpiryFilter, setPortfolioExpiryFilter] = useState<'all' | 'expiring'>('all');
  const [profileModalEmployeeId, setProfileModalEmployeeId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const displayToast = (message: string, durationMs = 3200) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(message);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, durationMs);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const unsubscribe = dataStore.subscribe(setDb);
    return unsubscribe;
  }, []);

  useEffect(() => {
    return onStorageError((message) => {
      displayToast(message, 4500);
    });
  }, []);

  useEffect(() => {
    const onHashChange = () => setRoute(readHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const showToast = (message: string) => {
    displayToast(message, 3200);
  };

  const navigate = (nextRoute: RouteId) => {
    setRoute(nextRoute);
    window.location.hash = `#/${nextRoute}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPortfolio = (
    typeFilter: DrugType | 'all' = 'all',
    expiryFilter: 'all' | 'expiring' = 'all',
  ) => {
    setPortfolioTypeFilter(typeFilter);
    setPortfolioExpiryFilter(expiryFilter);
    navigate('portfolio');
  };

  const handleCompanyChange = (companyId: CompanyId | 'all') => {
    if (!session) return;
    const next = authService.setSelectedCompany(session, companyId);
    setSession(next);
  };

  const handleLogin = (identifier: string, password: string): string | null => {
    const result = authService.loginWithPassword(identifier, password);
    if (!result.session) {
      return result.error ?? 'نام کاربری یا رمز عبور نادرست است.';
    }
    setSession(result.session);
    navigate('dashboard');
    showToast('ورود به پورتال گروه دارویی اوین با موفقیت انجام شد.');
    return null;
  };

  const handleOtpLogin = (identifier: string): string | null => {
    const result = authService.loginWithIdentifier(identifier);
    if (!result.session) {
      return result.error ?? 'کاربری با این شماره تلفن یافت نشد.';
    }
    setSession(result.session);
    navigate('dashboard');
    showToast('ورود با رمز یک‌بارمصرف با موفقیت انجام شد.');
    return null;
  };

  const handleLogout = () => {
    authService.logout();
    setSession(null);
    setChatDrawerOpen(false);
    setHrDrawerOpen(false);
    setProfileModalEmployeeId(null);
  };

  const handleRoleChange = (role: UserRole) => {
    if (!session) return;
    const next = authService.switchRoleView(session, role);
    setSession(next);
    if (role !== 'admin') {
      setPermissionsOpen(false);
    }
    const actorOverrides = db.employees.find(
      (e) => e.id === session.employeeId,
    )?.permissionOverrides;
    if (!canViewHrAnalytics(role, actorOverrides)) {
      setHrDrawerOpen(false);
    }
    showToast('نمای سطح دسترسی به‌روزرسانی شد.');
  };

  const currentUser = session
    ? (db.employees.find((e) => e.id === session.employeeId) ?? null)
    : null;

  // Fail-closed: if the signed-in employee record was deleted, clear session & redirect
  useEffect(() => {
    if (session && !currentUser) {
      authService.logout();
      setSession(null);
      setChatDrawerOpen(false);
      setHrDrawerOpen(false);
      setProfileModalEmployeeId(null);
      window.location.hash = '#/login';
    }
  }, [session, currentUser]);

  const handleStartDirectChat = (targetEmployeeId: string, greetingDraft?: string) => {
    if (!currentUser) return;
    try {
      const thread = chatService.ensureDirectThread(currentUser.id, targetEmployeeId);
      setProfileModalEmployeeId(null);
      setChatInitialThreadId(thread.id);
      setChatInitialDraft(greetingDraft ?? null);
      setChatDrawerOpen(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'امکان شروع گفتگو وجود ندارد.');
    }
  };

  const handleStartGroupChat = (targetEmployeeId: string) => {
    if (!currentUser) return;
    const target = db.employees.find((e) => e.id === targetEmployeeId);
    const thread = chatService.createGroupThread(`گروه با ${target?.fullName ?? 'همکار'}`, [
      currentUser.id,
      targetEmployeeId,
    ]);
    setProfileModalEmployeeId(null);
    setChatInitialThreadId(thread.id);
    setChatInitialDraft(null);
    setChatDrawerOpen(true);
  };

  const handleAddNewsToCalendar = (evt: NewsEvent) => {
    if (!currentUser || !session) return;
    const res = calendarService.addFromNewsEvent(
      evt,
      currentUser.id,
      session.role,
      currentUser.permissionOverrides,
    );
    showToast(
      res.alreadyExisted
        ? 'این رویداد قبلاً به تقویم شما اضافه شده است.'
        : 'رویداد با تاریخ واقعی در تقویم پیشخوان ثبت شد.',
    );
  };

  if (!session || !currentUser) {
    return (
      <LoginPage
        companies={db.companies}
        drugPortfolio={db.drugPortfolio}
        onLogin={handleLogin}
        onOtpLogin={handleOtpLogin}
      />
    );
  }

  const actualRole = session.actualRole ?? currentUser.systemRole;

  const activeCompanyId = session.selectedCompanyId ?? 'all';
  const visibleChatThreads = chatService.getThreadsForUser(db.chatThreads, currentUser.id);
  const unreadChatCount = visibleChatThreads.reduce((sum, t) => sum + t.unreadCount, 0);
  const inspectedEmployee = profileModalEmployeeId
    ? (db.employees.find((e) => e.id === profileModalEmployeeId) ?? null)
    : null;

  return (
    <>
      <AppShell
        currentRoute={route}
        onNavigate={navigate}
        companies={db.companies}
        activeCompanyId={activeCompanyId}
        onCompanyChange={handleCompanyChange}
        onOpenCreateCompany={() => setCreateCompanyOpen(true)}
        onOpenPermissions={() => setPermissionsOpen(true)}
        currentUser={currentUser}
        activeRole={session.role}
        actualRole={actualRole}
        onRoleChange={handleRoleChange}
        unreadChatCount={unreadChatCount}
        onOpenChatDrawer={() => {
          setChatInitialThreadId(null);
          setChatInitialDraft(null);
          setChatDrawerOpen(true);
        }}
        onLogout={handleLogout}
      >
        {route === 'dashboard' && (
          <DashboardPage
            db={db}
            currentUser={currentUser}
            activeRole={session.role}
            activeCompanyId={activeCompanyId}
            onNavigate={navigate}
            onOpenPortfolio={handleOpenPortfolio}
            onOpenHrDrawer={() => {
              if (canViewHrAnalytics(session.role, currentUser.permissionOverrides)) {
                setHrDrawerOpen(true);
              } else {
                showToast('دسترسی تحلیل منابع انسانی برای نقش شما فعال نیست.');
              }
            }}
            onOpenChatDrawer={() => {
              setChatInitialThreadId(null);
              setChatInitialDraft(null);
              setChatDrawerOpen(true);
            }}
            onAddNewsToCalendar={handleAddNewsToCalendar}
            onCongratulateBirthday={handleStartDirectChat}
            onOpenEmployeeProfile={setProfileModalEmployeeId}
            onNotify={showToast}
          />
        )}
        {route === 'portfolio' && (
          <PortfolioPage
            key={`${activeCompanyId}-${portfolioTypeFilter}-${portfolioExpiryFilter}`}
            db={db}
            activeRole={session.role}
            permissionOverrides={currentUser.permissionOverrides}
            activeCompanyId={activeCompanyId}
            initialTypeFilter={portfolioTypeFilter}
            initialExpiryFilter={portfolioExpiryFilter}
            onCompanyFilterChange={handleCompanyChange}
            onNotify={showToast}
          />
        )}
        {route === 'news' && (
          <NewsEventsPage
            db={db}
            activeRole={session.role}
            onAddToCalendar={handleAddNewsToCalendar}
          />
        )}
        {route === 'org-chart' && (
          <OrgChartPage
            db={db}
            currentUserId={currentUser.id}
            activeRole={session.role}
            permissionOverrides={currentUser.permissionOverrides}
            activeCompanyId={activeCompanyId}
            focusAnalyticsSignal={orgAnalyticsSignal}
            editMembershipsRequest={editMembershipsReq}
            onCompanyChange={handleCompanyChange}
            onOpenCreateCompany={() => setCreateCompanyOpen(true)}
            onOpenPermissions={() => setPermissionsOpen(true)}
            onOpenEmployeeProfile={setProfileModalEmployeeId}
            onNotify={showToast}
          />
        )}
        {route === 'academy' && (
          <AcademyPage
            db={db}
            currentUserId={currentUser.id}
            actorName={currentUser.fullName}
            activeRole={session.role}
            permissionOverrides={currentUser.permissionOverrides}
            onNotify={showToast}
          />
        )}
        {route === 'attendance' && (
          <AttendancePage
            db={db}
            currentUser={currentUser}
            activeRole={session.role}
            onNotify={showToast}
          />
        )}
        {route === 'messages' && <MessagesPage db={db} currentUserId={currentUser.id} />}
        {route === 'ai-hub' && (
          <AiHubPage
            db={db}
            activeRole={session.role}
            permissionOverrides={currentUser.permissionOverrides}
            onNotify={showToast}
          />
        )}
        {route === 'import' && (
          <ImportCenterPage
            db={db}
            activeRole={session.role}
            permissionOverrides={currentUser.permissionOverrides}
            actorName={currentUser.fullName}
            onNotify={showToast}
          />
        )}
        {route === 'profile' && (
          <ProfilePage
            db={db}
            currentUser={currentUser}
            onOpenPublicProfile={setProfileModalEmployeeId}
            onNavigate={navigate}
          />
        )}
      </AppShell>

      <HrAnalyticsDrawer
        isOpen={hrDrawerOpen && canViewHrAnalytics(session.role, currentUser.permissionOverrides)}
        onClose={() => setHrDrawerOpen(false)}
        db={db}
        activeCompanyId={activeCompanyId}
        onNavigateOrgChart={(companyId, targetRoute, focusAnalytics) => {
          handleCompanyChange(companyId);
          navigate(targetRoute);
          if (focusAnalytics) {
            setOrgAnalyticsSignal((n) => n + 1);
          }
        }}
      />

      <ChatDrawer
        isOpen={chatDrawerOpen}
        onClose={() => setChatDrawerOpen(false)}
        threads={visibleChatThreads}
        messages={db.chatMessages}
        employees={db.employees}
        currentUserId={currentUser.id}
        initialThreadId={chatInitialThreadId}
        initialDraftText={chatInitialDraft}
      />

      <CreateCompanyModal
        isOpen={createCompanyOpen}
        onClose={() => setCreateCompanyOpen(false)}
        activeRole={session.role}
        onCreated={(company) => {
          handleCompanyChange(company.id);
          showToast(`شرکت «${company.nameFa}» با موفقیت اضافه شد.`);
        }}
      />

      <PermissionsModal
        isOpen={permissionsOpen}
        onClose={() => setPermissionsOpen(false)}
        employees={db.employees}
        activeRole={session.role}
        onNotify={showToast}
      />

      <EmployeeProfileModal
        employee={inspectedEmployee}
        companies={db.companies}
        departments={db.departments}
        employees={db.employees}
        currentUserId={currentUser.id}
        activeRole={session.role}
        canEditMemberships={canManageOrgStructure(session.role, currentUser.permissionOverrides)}
        onClose={() => setProfileModalEmployeeId(null)}
        onStartDirectChat={handleStartDirectChat}
        onStartGroupChat={handleStartGroupChat}
        onAddCompanyMembership={(employeeId) => {
          setProfileModalEmployeeId(null);
          navigate('org-chart');
          setEditMembershipsReq({ employeeId, nonce: Date.now() });
        }}
        onOpenEmployee={setProfileModalEmployeeId}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white shadow-xl lg:bottom-6 animate-fade-up"
        >
          {toast}
        </div>
      )}
    </>
  );
}
export default App;

import { useEffect, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { ChatDrawer } from './components/chat/ChatDrawer';
import { HrAnalyticsDrawer } from './components/dashboard/HrAnalyticsDrawer';
import { CreateCompanyModal } from './components/modals/CreateCompanyModal';
import { EmployeeProfileModal } from './components/profile/EmployeeProfileModal';
import { AcademyPage } from './pages/AcademyPage';
import { AiHubPage } from './pages/AiHubPage';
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
import { hasPermission } from './utils/permissions';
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
  'news',
  'org-chart',
  'academy',
  'messages',
  'ai-hub',
  'import',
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
  const [createCompanyOpen, setCreateCompanyOpen] = useState(false);
  const [portfolioTypeFilter, setPortfolioTypeFilter] = useState<DrugType | 'all'>('all');
  const [profileModalEmployeeId, setProfileModalEmployeeId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = dataStore.subscribe(setDb);
    return unsubscribe;
  }, []);

  useEffect(() => {
    const onHashChange = () => setRoute(readHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 3200);
  };

  const navigate = (nextRoute: RouteId) => {
    setRoute(nextRoute);
    window.location.hash = `#/${nextRoute}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPortfolio = (typeFilter: DrugType | 'all' = 'all') => {
    setPortfolioTypeFilter(typeFilter);
    navigate('portfolio');
  };

  const handleCompanyChange = (companyId: CompanyId | 'all') => {
    if (!session) return;
    const next = authService.setSelectedCompany(session, companyId);
    setSession(next);
  };

  const handleExecutiveLogin = () => {
    const next = authService.loginAsExecutive();
    setSession(next);
    navigate('dashboard');
    showToast('خوش آمدید! وارد پورتال سازمانی گروه دارویی اوین شدید.');
  };

  const handleEmailLogin = (email: string): string | null => {
    const result = authService.loginWithEmail(email);
    if (!result.session) {
      return result.error ?? 'کاربری با این ایمیل سازمانی یافت نشد.';
    }
    setSession(result.session);
    navigate('dashboard');
    showToast('ورود به پورتال با موفقیت انجام شد.');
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
    showToast('نمای سطح دسترسی به‌روزرسانی شد.');
  };

  const handleResetPortal = () => {
    if (!session || !hasPermission(session.role, 'portal:reset')) {
      showToast('فقط مدیر سیستم مجاز به بازنشانی داده‌های سامانه است.');
      return;
    }
    const confirmed = window.confirm(
      'آیا از بازنشانی داده‌های سامانه به وضعیت اولیه مطمئن هستید؟ تمامی تغییرات ذخیره‌شده بازگردانی خواهند شد.',
    );
    if (!confirmed) return;
    dataStore.resetPortalData();
    showToast('داده‌های سامانه با موفقیت بازنشانی شدند.');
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
    const thread = chatService.createGroupThread(`همکاری با ${target?.fullName ?? 'همکار'}`, [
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
    const res = calendarService.addFromNewsEvent(evt, currentUser.id, session.role);
    showToast(
      res.alreadyExisted
        ? 'این رویداد قبلاً به تقویم شما اضافه شده است.'
        : 'رویداد با موفقیت به تقویم پیشخوان اضافه شد.',
    );
  };

  if (!session || !currentUser) {
    return (
      <LoginPage
        companies={db.companies}
        onExecutiveLogin={handleExecutiveLogin}
        onEmailLogin={handleEmailLogin}
      />
    );
  }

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
        currentUser={currentUser}
        activeRole={session.role}
        onRoleChange={handleRoleChange}
        unreadChatCount={unreadChatCount}
        onOpenChatDrawer={() => {
          setChatInitialThreadId(null);
          setChatInitialDraft(null);
          setChatDrawerOpen(true);
        }}
        onResetPortal={handleResetPortal}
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
            onOpenHrDrawer={() => setHrDrawerOpen(true)}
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
            key={`${activeCompanyId}-${portfolioTypeFilter}`}
            db={db}
            activeRole={session.role}
            activeCompanyId={activeCompanyId}
            initialTypeFilter={portfolioTypeFilter}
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
            activeRole={session.role}
            activeCompanyId={activeCompanyId}
            onCompanyChange={handleCompanyChange}
            onOpenCreateCompany={() => setCreateCompanyOpen(true)}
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
            onNotify={showToast}
          />
        )}
        {route === 'messages' && <MessagesPage db={db} currentUserId={currentUser.id} />}
        {route === 'ai-hub' && <AiHubPage db={db} activeRole={session.role} onNotify={showToast} />}
        {route === 'import' && (
          <ImportCenterPage
            db={db}
            activeRole={session.role}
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
        isOpen={hrDrawerOpen}
        onClose={() => setHrDrawerOpen(false)}
        db={db}
        activeCompanyId={activeCompanyId}
        onNavigateOrgChart={(companyId, targetRoute) => {
          handleCompanyChange(companyId);
          navigate(targetRoute);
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

      <EmployeeProfileModal
        employee={inspectedEmployee}
        companies={db.companies}
        departments={db.departments}
        employees={db.employees}
        currentUserId={currentUser.id}
        onClose={() => setProfileModalEmployeeId(null)}
        onStartDirectChat={handleStartDirectChat}
        onStartGroupChat={handleStartGroupChat}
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

import { useEffect, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { ChatDrawer } from './components/chat/ChatDrawer';
import { EmployeeProfileModal } from './components/profile/EmployeeProfileModal';
import { AcademyPage } from './pages/AcademyPage';
import { AiHubPage } from './pages/AiHubPage';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { MessagesPage } from './pages/MessagesPage';
import { NewsEventsPage } from './pages/NewsEventsPage';
import { OrgChartPage } from './pages/OrgChartPage';
import { ProfilePage } from './pages/ProfilePage';
import { authService } from './services/authService';
import { chatService } from './services/chatService';
import { dataStore } from './services/dataStore';
import type { PortalDatabase, RouteId, UserRole, UserSession } from './types';

const VALID_ROUTES: RouteId[] = [
  'dashboard',
  'news',
  'org-chart',
  'academy',
  'messages',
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

  const handleDemoLogin = () => {
    const next = authService.loginAsDemoAdmin();
    setSession(next);
    navigate('dashboard');
    showToast('خوش آمدید! وارد نسخه دموی مدیریتی شدید.');
  };

  const handleEmailLogin = (email: string) => {
    const next = authService.loginWithEmail(email);
    setSession(next);
    navigate('dashboard');
    showToast('ورود به پورتال با موفقیت انجام شد.');
  };

  const handleLogout = () => {
    authService.logout();
    setSession(null);
    setChatDrawerOpen(false);
    setProfileModalEmployeeId(null);
  };

  const handleRoleChange = (role: UserRole) => {
    if (!session) return;
    const next = authService.switchRoleForDemo(session, role);
    setSession(next);
    showToast('نقش کاربری دمو به‌روزرسانی شد.');
  };

  const handleResetDemo = () => {
    dataStore.resetDemoData();
    showToast('داده‌های دمو با موفقیت به حالت اولیه بازنشانی شدند.');
  };

  const currentUser =
    (session && db.employees.find((e) => e.id === session.employeeId)) || db.employees[0];

  const handleStartDirectChat = (targetEmployeeId: string) => {
    const thread = chatService.ensureDirectThread(currentUser.id, targetEmployeeId);
    setProfileModalEmployeeId(null);
    setChatInitialThreadId(thread.id);
    setChatDrawerOpen(true);
  };

  const handleStartGroupChat = (targetEmployeeId: string) => {
    const target = db.employees.find((e) => e.id === targetEmployeeId);
    const thread = chatService.createGroupThread(`همکاری با ${target?.fullName ?? 'همکار'}`, [
      currentUser.id,
      targetEmployeeId,
    ]);
    setProfileModalEmployeeId(null);
    setChatInitialThreadId(thread.id);
    setChatDrawerOpen(true);
  };

  if (!session) {
    return (
      <LoginPage
        companies={db.companies}
        onDemoLogin={handleDemoLogin}
        onEmailLogin={handleEmailLogin}
      />
    );
  }

  const unreadChatCount = db.chatThreads.reduce((sum, t) => sum + t.unreadCount, 0);
  const inspectedEmployee = profileModalEmployeeId
    ? (db.employees.find((e) => e.id === profileModalEmployeeId) ?? null)
    : null;

  return (
    <>
      <AppShell
        currentRoute={route}
        onNavigate={navigate}
        currentUser={currentUser}
        activeRole={session.role}
        onRoleChange={handleRoleChange}
        unreadChatCount={unreadChatCount}
        onOpenChatDrawer={() => {
          setChatInitialThreadId(null);
          setChatDrawerOpen(true);
        }}
        onResetDemo={handleResetDemo}
        onLogout={handleLogout}
      >
        {route === 'dashboard' && (
          <DashboardPage
            db={db}
            currentUserId={currentUser.id}
            onNavigate={navigate}
            onCongratulateBirthday={handleStartDirectChat}
            onOpenEmployeeProfile={setProfileModalEmployeeId}
          />
        )}
        {route === 'news' && <NewsEventsPage db={db} activeRole={session.role} />}
        {route === 'org-chart' && (
          <OrgChartPage
            db={db}
            activeRole={session.role}
            onOpenEmployeeProfile={setProfileModalEmployeeId}
          />
        )}
        {route === 'academy' && (
          <AcademyPage db={db} currentUserId={currentUser.id} activeRole={session.role} />
        )}
        {route === 'messages' && <MessagesPage db={db} currentUserId={currentUser.id} />}
        {route === 'ai-hub' && <AiHubPage />}
        {route === 'profile' && (
          <ProfilePage
            db={db}
            currentUser={currentUser}
            onOpenPublicProfile={setProfileModalEmployeeId}
          />
        )}
      </AppShell>

      <ChatDrawer
        isOpen={chatDrawerOpen}
        onClose={() => setChatDrawerOpen(false)}
        threads={db.chatThreads}
        messages={db.chatMessages}
        employees={db.employees}
        currentUserId={currentUser.id}
        initialThreadId={chatInitialThreadId}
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

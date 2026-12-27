import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Edit3,
  GitBranch,
  Layers,
  LayoutGrid,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { CompanyId, Department, Employee, PortalDatabase, UserRole } from '../types';
import { getCompanyBrand } from '../data/brandConfig';
import { AVATAR_PALETTE } from '../data/seed';
import { SubsidiaryMark } from '../components/layout/SubsidiaryMark';
import { orgService } from '../services/orgService';
import { generateUniqueHandle } from '../utils/handleGenerator';
import { isoDateToJalaliKey, jalaliKeyToIsoDate } from '../utils/jalali';
import {
  canAssignRole,
  canCreateCompany,
  canManageOrgStructure,
  canViewHrAnalytics,
  ROLE_LABELS,
  type PermissionOverrides,
} from '../utils/permissions';
import { toEnglishDigits, toPersianDigits } from '../utils/persian';
import { normalizePersianName } from '../utils/textNormalize';
import {
  departmentSchema,
  employeeSchema,
  type DepartmentInput,
  type EmployeeInput,
} from '../utils/schemas';
import { HrAnalyticsCharts } from '../components/analytics/HrAnalyticsCharts';
import { InfoTooltip, Tooltip } from '../components/common/Tooltip';
import { OrgTreeView } from '../components/org/OrgTreeView';
import { Avatar, AVATAR_STYLE_COUNT } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

interface OrgChartPageProps {
  db: PortalDatabase;
  currentUserId: string;
  activeRole: UserRole;
  permissionOverrides?: PermissionOverrides;
  activeCompanyId: CompanyId | 'all';
  focusAnalyticsSignal?: number;
  editMembershipsRequest?: { employeeId: string; nonce: number } | null;
  onCompanyChange: (companyId: CompanyId | 'all') => void;
  onOpenCreateCompany: () => void;
  onOpenPermissions?: () => void;
  onOpenEmployeeProfile: (employeeId: string) => void;
  onNotify: (msg: string) => void;
}

const DEPT_TONE_RING: Record<Department['colorTone'], string> = {
  navy: 'border-r-slate-900',
  blue: 'border-r-blue-800',
  sage: 'border-r-emerald-600',
  amber: 'border-r-amber-500',
  slate: 'border-r-slate-500',
};

export function OrgChartPage({
  db,
  currentUserId,
  activeRole,
  permissionOverrides,
  activeCompanyId,
  focusAnalyticsSignal = 0,
  editMembershipsRequest = null,
  onCompanyChange,
  onOpenCreateCompany,
  onOpenPermissions,
  onOpenEmployeeProfile,
  onNotify,
}: OrgChartPageProps) {
  const canManage = canManageOrgStructure(activeRole, permissionOverrides);
  const canAddCompany = canCreateCompany(activeRole, permissionOverrides);
  const canSeeAnalytics = canViewHrAnalytics(activeRole, permissionOverrides);

  const [selectedCompanyId, setSelectedCompanyId] = useState<CompanyId>(
    activeCompanyId === 'all' ? (db.companies[0]?.id ?? 'avin-darou') : activeCompanyId,
  );
  const [focusedDeptId, setFocusedDeptId] = useState<string | null>(null);
  const [collapsedDeptIds, setCollapsedDeptIds] = useState<Set<string>>(() => new Set());
  const [departmentsSectionOpen, setDepartmentsSectionOpen] = useState(true);
  const [viewMode, setViewMode] = useState<'cards' | 'tree'>('cards');
  const [searchQuery, setSearchQuery] = useState('');
  const [analyticsOpen, setAnalyticsOpen] = useState(focusAnalyticsSignal > 0);

  useEffect(() => {
    if (focusAnalyticsSignal > 0) {
      setAnalyticsOpen(true);
      setTimeout(() => {
        document
          .getElementById('org-analytics')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  }, [focusAnalyticsSignal]);

  useEffect(() => {
    if (!editMembershipsRequest) return;
    const emp = db.employees.find((e) => e.id === editMembershipsRequest.employeeId);
    if (!emp) return;
    openEditEmployee(emp);
    setTimeout(() => {
      document
        .getElementById('emp-memberships-section')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editMembershipsRequest?.nonce]);

  useEffect(() => {
    if (activeCompanyId !== 'all' && activeCompanyId !== selectedCompanyId) {
      setSelectedCompanyId(activeCompanyId);
      setFocusedDeptId(null);
    }
  }, [activeCompanyId, selectedCompanyId]);

  // Department CRUD modal state
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
  const [deptForm, setDeptForm] = useState<DepartmentInput>({
    companyId: 'avin-darou',
    name: '',
    code: '',
    description: '',
    parentDepartmentId: null,
    headEmployeeId: null,
    colorTone: 'blue',
  });
  const [deptError, setDeptError] = useState('');
  const [deptActionError, setDeptActionError] = useState('');
  const [deleteDeptTarget, setDeleteDeptTarget] = useState<Department | null>(null);
  const [removeMemberTarget, setRemoveMemberTarget] = useState<{
    emp: Employee;
    dept: Department;
  } | null>(null);
  const [deleteEmpTarget, setDeleteEmpTarget] = useState<string | null>(null);

  // Employee CRUD modal state
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmpId, setEditingEmpId] = useState<string | null>(null);
  const [handleManuallyEdited, setHandleManuallyEdited] = useState(false);
  const [skillInput, setSkillInput] = useState('');
  const [languageInput, setLanguageInput] = useState('');
  const [joinDateJalali, setJoinDateJalali] = useState('');
  const [empForm, setEmpForm] = useState<EmployeeInput>({
    fullName: '',
    handle: '',
    email: '',
    phoneExt: '100',
    directPhone: '',
    mobilePhone: '',
    linkedinUrl: '',
    officeLocation: 'تهران، دفتر مرکزی',
    systemRole: 'employee',
    primaryTitle: '',
    bio: '',
    officialJobDescription: '',
    joinDate: '2026-12-22',
    age: 30,
    avatarColor: AVATAR_PALETTE[0],
    avatarStyle: 0,
    managerId: null,
    skills: [],
    languages: ['فارسی'],
    memberships: [],
  });
  const [empError, setEmpError] = useState('');

  const companyDepts = useMemo(
    () => db.departments.filter((d) => d.companyId === selectedCompanyId),
    [db.departments, selectedCompanyId],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchingEmployeesGlobal = useMemo(() => {
    if (!normalizedQuery) return [];
    return db.employees.filter((emp) =>
      `${emp.fullName} ${emp.handle} ${emp.primaryTitle} ${emp.email}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [db.employees, normalizedQuery]);

  const visibleDepartments = useMemo(() => {
    let list = companyDepts;
    if (focusedDeptId) {
      list = list.filter((d) => d.id === focusedDeptId || d.parentDepartmentId === focusedDeptId);
    }
    if (normalizedQuery) {
      list = list.filter((d) => {
        const deptMatches = `${d.name} ${d.code} ${d.description}`
          .toLowerCase()
          .includes(normalizedQuery);
        const hasMatchingMember = db.employees.some(
          (emp) =>
            emp.memberships.some((m) => m.departmentId === d.id) &&
            `${emp.fullName} ${emp.primaryTitle}`.toLowerCase().includes(normalizedQuery),
        );
        return deptMatches || hasMatchingMember;
      });
    }
    return list;
  }, [companyDepts, focusedDeptId, normalizedQuery, db.employees]);

  const focusedDept = companyDepts.find((d) => d.id === focusedDeptId) ?? null;

  const allVisibleCollapsed =
    visibleDepartments.length > 0 && visibleDepartments.every((d) => collapsedDeptIds.has(d.id));

  const toggleDeptCollapse = (deptId: string) => {
    setCollapsedDeptIds((prev) => {
      const next = new Set(prev);
      if (next.has(deptId)) next.delete(deptId);
      else next.add(deptId);
      return next;
    });
  };

  const toggleAllVisibleDepts = () => {
    setCollapsedDeptIds((prev) => {
      const next = new Set(prev);
      if (allVisibleCollapsed) {
        visibleDepartments.forEach((d) => next.delete(d.id));
      } else {
        visibleDepartments.forEach((d) => next.add(d.id));
      }
      return next;
    });
  };

  const openAddDept = () => {
    setEditingDeptId(null);
    setDeptForm({
      companyId: selectedCompanyId,
      name: '',
      code: '',
      description: '',
      parentDepartmentId: companyDepts[0]?.id ?? null,
      headEmployeeId: db.employees[0]?.id ?? null,
      colorTone: 'blue',
    });
    setDeptError('');
    setDeptModalOpen(true);
  };

  const openEditDept = (dept: Department) => {
    setEditingDeptId(dept.id);
    setDeptForm({
      companyId: dept.companyId,
      name: dept.name,
      code: dept.code,
      description: dept.description,
      parentDepartmentId: dept.parentDepartmentId,
      headEmployeeId: dept.headEmployeeId,
      colorTone: dept.colorTone,
    });
    setDeptError('');
    setDeptModalOpen(true);
  };

  const handleDeptSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = departmentSchema.safeParse(deptForm);
    if (!parsed.success) {
      setDeptError(parsed.error.issues[0]?.message ?? 'اطلاعات دپارتمان نامعتبر است');
      return;
    }
    try {
      if (editingDeptId) {
        orgService.updateDepartment(editingDeptId, parsed.data);
      } else {
        orgService.addDepartment(parsed.data);
      }
      setDeptError('');
      setDeptModalOpen(false);
    } catch (err) {
      setDeptError(err instanceof Error ? err.message : 'خطا در ذخیره‌سازی دپارتمان');
    }
  };

  const handleDeleteDept = (dept: Department) => {
    setDeleteDeptTarget(dept);
  };

  const confirmDeleteDept = () => {
    if (!deleteDeptTarget) return;
    try {
      orgService.deleteDepartment(deleteDeptTarget.id);
      if (focusedDeptId === deleteDeptTarget.id) setFocusedDeptId(null);
      setDeptActionError('');
      onNotify(`دپارتمان «${deleteDeptTarget.name}» حذف شد.`);
    } catch (err) {
      setDeptActionError(err instanceof Error ? err.message : 'امکان حذف دپارتمان وجود ندارد.');
    }
    setDeleteDeptTarget(null);
  };

  const openAddEmployee = (preselectedDept?: Department) => {
    const targetCompanyId = preselectedDept?.companyId ?? selectedCompanyId;
    const targetDeptId =
      preselectedDept?.id ?? db.departments.find((d) => d.companyId === targetCompanyId)?.id ?? '';
    setEditingEmpId(null);
    setHandleManuallyEdited(false);
    setSkillInput('');
    setLanguageInput('');
    const todayIso = new Date().toISOString().slice(0, 10);
    setJoinDateJalali((isoDateToJalaliKey(todayIso) ?? '1405-10-06').replace(/-/g, '/'));
    setEmpForm({
      fullName: '',
      handle: '',
      email: '',
      phoneExt: '190',
      directPhone: '',
      mobilePhone: '',
      linkedinUrl: '',
      officeLocation: 'تهران، دفتر مرکزی',
      systemRole: 'employee',
      primaryTitle: '',
      bio: 'همکار متخصص در گروه دارویی اوین.',
      officialJobDescription: '',
      joinDate: todayIso,
      age: 30,
      avatarColor: AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)],
      avatarStyle: Math.floor(Math.random() * AVATAR_STYLE_COUNT),
      managerId: preselectedDept?.headEmployeeId ?? null,
      skills: [],
      languages: ['فارسی', 'انگلیسی'],
      memberships: targetDeptId
        ? [
            {
              companyId: targetCompanyId,
              departmentId: targetDeptId,
              roleTitle: preselectedDept ? `کارشناس ${preselectedDept.name}` : 'کارشناس',
              isPrimary: true,
              activityNote: 'فعالیت تخصصی دپارتمان',
            },
          ]
        : [],
    });
    setEmpError('');
    setEmpModalOpen(true);
  };

  const openEditEmployee = (emp: Employee) => {
    setEditingEmpId(emp.id);
    setHandleManuallyEdited(true);
    setSkillInput('');
    setLanguageInput('');
    setJoinDateJalali((isoDateToJalaliKey(emp.joinDate) ?? emp.joinDate).replace(/-/g, '/'));
    setEmpForm({
      fullName: normalizePersianName(emp.fullName),
      handle: emp.handle,
      email: emp.email,
      phoneExt: emp.phoneExt,
      directPhone: emp.directPhone ?? '',
      mobilePhone: emp.mobilePhone ?? '',
      linkedinUrl: emp.linkedinUrl ?? '',
      officeLocation: emp.officeLocation ?? '',
      systemRole: emp.systemRole,
      primaryTitle: emp.primaryTitle,
      bio: emp.bio,
      officialJobDescription: emp.officialJobDescription,
      joinDate: emp.joinDate,
      age: emp.age,
      avatarColor: emp.avatarColor,
      avatarStyle: emp.avatarStyle ?? 0,
      managerId: emp.managerId ?? null,
      skills: [...emp.skills],
      languages: [...emp.languages],
      memberships: emp.memberships.map((m) => ({ ...m })),
    });
    setEmpError('');
    setEmpModalOpen(true);
  };

  const addTag = (field: 'skills' | 'languages', rawValue: string) => {
    const clean = rawValue.trim();
    if (!clean) return;
    setEmpForm((prev) => {
      const current = prev[field] ?? [];
      if (current.some((item) => item.toLowerCase() === clean.toLowerCase())) return prev;
      return { ...prev, [field]: [...current, clean] };
    });
    if (field === 'skills') setSkillInput('');
    else setLanguageInput('');
  };

  const removeTag = (field: 'skills' | 'languages', tag: string) => {
    setEmpForm((prev) => ({
      ...prev,
      [field]: (prev[field] ?? []).filter((item) => item !== tag),
    }));
  };

  const handleEmpSubmit = (e: FormEvent) => {
    e.preventDefault();
    const jalaliNormalized = toEnglishDigits(joinDateJalali).trim().replace(/\//g, '-');
    const jMatch = /^(1[34]\d{2})-(\d{1,2})-(\d{1,2})$/.exec(jalaliNormalized);
    let convertedJoinIso = empForm.joinDate;
    if (jalaliNormalized) {
      if (!jMatch) {
        setEmpError('فرمت تاریخ شروع همکاری شمسی نامعتبر است (مثال: ۱۴۰۲/۰۳/۰۱).');
        return;
      }
      const m = Number(jMatch[2]);
      const d = Number(jMatch[3]);
      if (m < 1 || m > 12 || d < 1 || d > 31) {
        setEmpError('ماه یا روز تاریخ شروع همکاری شمسی نامعتبر است.');
        return;
      }
      convertedJoinIso = jalaliKeyToIsoDate(
        `${jMatch[1]}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      );
      if (!convertedJoinIso) {
        setEmpError('تبدیل تاریخ شمسی شروع همکاری ممکن نشد.');
        return;
      }
    }

    const payload: EmployeeInput = {
      ...empForm,
      fullName: normalizePersianName(empForm.fullName),
      joinDate: convertedJoinIso,
      mobilePhone: empForm.mobilePhone?.trim() || undefined,
      skills: empForm.skills ?? [],
      languages: empForm.languages ?? [],
    };
    const parsed = employeeSchema.safeParse(payload);
    if (!parsed.success) {
      setEmpError(parsed.error.issues[0]?.message ?? 'اطلاعات همکار نامعتبر است');
      return;
    }
    try {
      if (editingEmpId) {
        orgService.updateEmployee(editingEmpId, parsed.data, activeRole);
        onNotify('اطلاعات همکار به‌روزرسانی شد.');
      } else {
        orgService.addEmployee(parsed.data, activeRole);
        onNotify('همکار جدید با موفقیت ثبت شد.');
      }
      setEmpError('');
      setEmpModalOpen(false);
    } catch (err) {
      setEmpError(err instanceof Error ? err.message : 'خطا در ذخیره‌سازی اطلاعات همکار');
    }
  };

  const handleRemoveFromDept = (emp: Employee, dept: Department) => {
    setRemoveMemberTarget({ emp, dept });
  };

  const confirmRemoveFromDept = () => {
    if (!removeMemberTarget) return;
    const { emp, dept } = removeMemberTarget;
    try {
      orgService.removeEmployeeFromDepartment(emp.id, dept.id);
      setDeptActionError('');
      onNotify(`${emp.fullName} از واحد ${dept.name} حذف شد.`);
    } catch (err) {
      setDeptActionError(
        err instanceof Error ? err.message : 'امکان حذف عضو از این واحد وجود ندارد.',
      );
    }
    setRemoveMemberTarget(null);
  };

  const addMembershipRow = () => {
    const firstDept =
      db.departments.find((d) => d.companyId === 'darou-darman-pars') ?? db.departments[0];
    setEmpForm((prev) => ({
      ...prev,
      memberships: [
        ...prev.memberships,
        {
          companyId: firstDept.companyId,
          departmentId: firstDept.id,
          roleTitle: 'همکار مشترک',
          isPrimary: prev.memberships.length === 0,
          activityNote: 'فعالیت همزمان در شرکت دوم',
        },
      ],
    }));
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Subsidiary Switcher & Search */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {db.companies.map((company) => {
              const active = company.id === selectedCompanyId;
              const brand = getCompanyBrand(company.id, db.companies);
              const memberCount = db.employees.filter((e) =>
                e.memberships.some((m) => m.companyId === company.id),
              ).length;
              return (
                <button
                  key={company.id}
                  type="button"
                  onClick={() => {
                    setSelectedCompanyId(company.id);
                    setFocusedDeptId(null);
                    onCompanyChange(company.id);
                  }}
                  className={`inline-flex items-center gap-2.5 rounded-2xl px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-200 hover:bg-sky-50'
                  }`}
                >
                  <SubsidiaryMark brand={brand} size="sm" />
                  <span>{brand.nameFa}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                      active
                        ? 'bg-white text-slate-900'
                        : 'bg-white text-slate-600 ring-1 ring-slate-200'
                    }`}
                  >
                    {toPersianDigits(memberCount)}
                  </span>
                </button>
              );
            })}
            {canAddCompany && (
              <button
                type="button"
                onClick={onOpenCreateCompany}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-dashed border-blue-300 bg-sky-50/70 px-3.5 py-2 text-xs font-bold text-blue-900 transition hover:bg-sky-100"
              >
                <Building2 className="h-4 w-4" />
                <span>شرکت جدید</span>
              </button>
            )}
            {activeRole === 'admin' && onOpenPermissions && (
              <button
                type="button"
                onClick={onOpenPermissions}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 transition hover:border-blue-300 hover:bg-sky-50 hover:text-blue-900"
              >
                <span>مدیریت دسترسی‌ها</span>
              </button>
            )}
          </div>

          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openAddDept}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                <Plus className="h-4 w-4 text-blue-900" />
                <span>افزودن دپارتمان</span>
              </button>
              <button
                type="button"
                onClick={() => openAddEmployee()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-900"
              >
                <UserPlus className="h-4 w-4" />
                <span>افزودن عضو</span>
              </button>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی نام همکار یا دپارتمان..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-10 pl-3.5 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* View Mode Toggle: Card Grid vs Tree View */}
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <Tooltip text="نمایش دپارتمان‌ها به‌صورت کارت‌های کنار هم" position="bottom">
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    viewMode === 'cards'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span>نمای کارتی</span>
                </button>
              </Tooltip>
              <Tooltip text="نمایش ساختار سلسله‌مراتبی از مدیریت عامل به پایین" position="bottom">
                <button
                  type="button"
                  onClick={() => setViewMode('tree')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    viewMode === 'tree'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  <span>نمای درختی</span>
                </button>
              </Tooltip>
            </div>

            {/* Collapse/Expand All toggle (Card View) */}
            {viewMode === 'cards' && visibleDepartments.length > 0 && (
              <Tooltip
                text={
                  allVisibleCollapsed
                    ? 'باز کردن کامل فهرست اعضای همه واحدها'
                    : 'بستن همه کارت‌های دپارتمان با نمایش خلاصه نفرات کلیدی'
                }
                position="bottom"
              >
                <button
                  type="button"
                  onClick={toggleAllVisibleDepts}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:bg-sky-50 hover:text-blue-900"
                >
                  {allVisibleCollapsed ? (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" />
                      <span>باز کردن همه</span>
                    </>
                  ) : (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" />
                      <span>جمع کردن همه</span>
                    </>
                  )}
                </button>
              </Tooltip>
            )}

            {/* Drill-down breadcrumb */}
            {viewMode === 'cards' && (
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setFocusedDeptId(null)}
                  className={`font-semibold transition ${
                    focusedDept ? 'text-blue-900 hover:underline' : 'text-slate-900'
                  }`}
                >
                  همه دپارتمان‌های {db.companies.find((c) => c.id === selectedCompanyId)?.nameFa}
                </button>
                {focusedDept && (
                  <>
                    <ChevronLeft className="h-3.5 w-3.5 text-slate-400" />
                    <span className="rounded-lg bg-sky-50 px-2.5 py-1 font-bold text-blue-900">
                      {focusedDept.name}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Instant global employee matches */}
        {normalizedQuery && matchingEmployeesGlobal.length > 0 && (
          <div className="mt-4 rounded-2xl border border-sky-200/80 bg-sky-50/50 p-3.5">
            <p className="mb-2 text-[11px] font-bold text-blue-900">
              نتایج سریع افراد در کل گروه ({toPersianDigits(matchingEmployeesGlobal.length)})
            </p>
            <div className="flex flex-wrap gap-2">
              {matchingEmployeesGlobal.map((emp) => (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => onOpenEmployeeProfile(emp.id)}
                  className="inline-flex items-center gap-2 rounded-xl border border-white bg-white px-3 py-1.5 text-xs shadow-xs transition hover:border-blue-200"
                >
                  <Avatar
                    initials={emp.avatarInitials}
                    styleIndex={emp.avatarStyle}
                    photoUrl={emp.avatarPhotoUrl}
                    size="xs"
                  />
                  <span className="font-bold text-slate-900">{emp.fullName}</span>
                  <span className="text-[10px] text-slate-500">
                    ({toPersianDigits(emp.memberships.length)} شرکت)
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Info Banner about single-record architecture */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200/70 bg-emerald-50/60 px-4 py-2.5 text-xs text-emerald-900">
        <span className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-emerald-700" />
          <span className="inline-flex flex-wrap items-center gap-1">
            ساختار <strong>تک‌رکورد چندشرکتی:</strong> همکاران فعال در چند شرکت تابعه تنها یک‌بار
            ثبت شده‌اند و بر اساس <strong>فعالیت واقعی</strong> تگ می‌خورند.
            <InfoTooltip
              text="همکارانی که هم‌زمان در بیش از یک شرکت تابعه گروه اوین فعالیت دارند (تعداد کل آن‌ها در کل گروه)."
              iconClassName="h-3.5 w-3.5 text-emerald-700 hover:text-emerald-900"
            />
          </span>
        </span>
        <span className="text-[11px] text-emerald-700">
          برای مشاهده جزئیات، روی نام هر واحد کلیک کنید.
        </span>
      </div>

      {/* Inline Team & Structure Analytics Panel (gated by hr:analytics) */}
      {canSeeAnalytics && (
        <section
          id="org-analytics"
          className="scroll-mt-20 rounded-3xl border border-slate-200 bg-white shadow-xs"
        >
          <button
            type="button"
            onClick={() => setAnalyticsOpen((prev) => !prev)}
            aria-expanded={analyticsOpen}
            className="flex w-full items-center justify-between gap-3 rounded-3xl px-5 py-3.5 text-right transition hover:bg-slate-50"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-blue-900">
                <BarChart3 className="h-4 w-4" />
              </span>
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <span>تحلیل و آمار ساختار تیم</span>
                  <InfoTooltip
                    text="خلاصه آماری تحصیلات، سابقه، نسبت جنسیت و ترکیب سازمانی شرکت انتخاب‌شده."
                    align="start"
                  />
                </h3>
                <p className="text-[11px] text-slate-500">
                  تحصیلات، نسبت جنسیت، وضعیت تأهل، نسبت مدیر به کارشناس و سابقه همکاری
                </p>
              </div>
            </div>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                analyticsOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {analyticsOpen && (
            <div className="rounded-b-3xl border-t border-slate-100 bg-slate-50/50 p-5">
              <HrAnalyticsCharts
                db={db}
                activeCompanyId={activeCompanyId}
                layout="grid"
                onSelectCompany={(companyId) => {
                  setSelectedCompanyId(companyId);
                  onCompanyChange(companyId);
                }}
              />
            </div>
          )}
        </section>
      )}

      {/* Department action error banner */}
      {deptActionError && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-2.5 text-xs font-medium text-orange-800">
          <span>{deptActionError}</span>
          <button
            type="button"
            onClick={() => setDeptActionError('')}
            className="text-[11px] font-bold underline"
          >
            بستن
          </button>
        </div>
      )}

      {/* Collapsible Departments Section (Grid / Tree View) */}
      <section className="rounded-3xl border border-slate-200 bg-white shadow-xs">
        <button
          type="button"
          onClick={() => setDepartmentsSectionOpen((prev) => !prev)}
          aria-expanded={departmentsSectionOpen}
          className="flex w-full items-center justify-between gap-3 rounded-3xl px-5 py-3.5 text-right transition hover:bg-slate-50"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-800">
              <Building2 className="h-4 w-4" />
            </span>
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <span>دپارتمان‌ها و واحدهای سازمانی</span>
                <Badge tone="ice" className="tabular-nums">
                  {toPersianDigits(visibleDepartments.length)} واحد
                </Badge>
              </h3>
              <p className="text-[11px] text-slate-500">
                {viewMode === 'tree'
                  ? 'نمایش ساختار سلسله‌مراتبی شرکت انتخاب‌شده'
                  : 'مشاهده، جمع‌کردن و مدیریت واحدها و اعضای فعال'}
              </p>
            </div>
          </div>
          {departmentsSectionOpen ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />
          )}
        </button>

        {departmentsSectionOpen && (
          <div className="rounded-b-3xl border-t border-slate-100 bg-slate-50/40 p-4 sm:p-5">
            {viewMode === 'tree' ? (
              <OrgTreeView
                employees={db.employees}
                companies={db.companies}
                activeCompanyId={selectedCompanyId}
                onOpenEmployeeProfile={onOpenEmployeeProfile}
              />
            ) : visibleDepartments.length === 0 ? (
              <EmptyState
                title="دپارتمانی یافت نشد"
                description="عبارت جستجو را تغییر دهید یا از دکمه افزودن دپارتمان استفاده کنید."
              />
            ) : (
              <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
                {visibleDepartments.map((dept) => {
                  const members = db.employees.filter((e) =>
                    e.memberships.some((m) => m.departmentId === dept.id),
                  );
                  const head = db.employees.find((e) => e.id === dept.headEmployeeId);
                  const otherMembers = head ? members.filter((e) => e.id !== head.id) : members;
                  const childCount = companyDepts.filter(
                    (d) => d.parentDepartmentId === dept.id,
                  ).length;
                  const isCollapsed = collapsedDeptIds.has(dept.id);

                  const isLeadershipTitle = (title: string) =>
                    /مدیر|سرپرست|مسئول|رئیس|معاون/.test(title);
                  const previewMembers = isCollapsed
                    ? [...members]
                        .sort((a, b) => {
                          const aIsHead = a.id === dept.headEmployeeId ? 1 : 0;
                          const bIsHead = b.id === dept.headEmployeeId ? 1 : 0;
                          if (aIsHead !== bIsHead) return bIsHead - aIsHead;
                          const aTitle =
                            a.memberships.find((m) => m.departmentId === dept.id)?.roleTitle ??
                            a.primaryTitle;
                          const bTitle =
                            b.memberships.find((m) => m.departmentId === dept.id)?.roleTitle ??
                            b.primaryTitle;
                          const aLead = isLeadershipTitle(aTitle) ? 1 : 0;
                          const bLead = isLeadershipTitle(bTitle) ? 1 : 0;
                          if (aLead !== bLead) return bLead - aLead;
                          return (a.joinDate || '9999').localeCompare(b.joinDate || '9999');
                        })
                        .slice(0, 3)
                    : [];
                  const extraMembersCount = Math.max(0, members.length - previewMembers.length);

                  return (
                    <div
                      key={dept.id}
                      className={`flex flex-col rounded-3xl border border-slate-200 border-r-4 bg-white shadow-xs transition hover:shadow-md ${
                        isCollapsed ? 'p-4' : 'p-5'
                      } ${DEPT_TONE_RING[dept.colorTone]}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setFocusedDeptId(focusedDeptId === dept.id ? null : dept.id)
                          }
                          className="min-w-0 flex-1 text-right"
                        >
                          <div className="flex items-center gap-2">
                            <h3 className="truncate text-sm font-extrabold text-slate-900 hover:text-blue-900">
                              {dept.name}
                            </h3>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <Tooltip
                              text={`کد شناسایی داخلی این واحد در شرکت ${
                                db.companies.find((c) => c.id === dept.companyId)?.nameFa ?? ''
                              } (برای تفکیک در گزارش‌ها و ورود اکسل)`}
                              align="start"
                            >
                              <span className="cursor-help rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                                {dept.code}
                              </span>
                            </Tooltip>
                            <Tooltip
                              text="تعداد کل اعضای این واحد (شامل مسئول دپارتمان)"
                              align="start"
                            >
                              <Badge tone="sage" className="tabular-nums">
                                {toPersianDigits(members.length)} عضو
                              </Badge>
                            </Tooltip>
                            {!isCollapsed && childCount > 0 && (
                              <Tooltip text="تعداد زیرواحدهای وابسته به این دپارتمان">
                                <Badge tone="ice" className="tabular-nums">
                                  {toPersianDigits(childCount)} زیرمجموعه
                                </Badge>
                              </Tooltip>
                            )}
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          {canManage && !isCollapsed && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditDept(dept)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-900"
                                aria-label="ویرایش دپارتمان"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteDept(dept)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-orange-50 hover:text-orange-700"
                                aria-label="حذف دپارتمان"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          <Tooltip
                            text={isCollapsed ? 'باز کردن کارت' : 'جمع کردن کارت'}
                            align="end"
                          >
                            <button
                              type="button"
                              onClick={() => toggleDeptCollapse(dept.id)}
                              aria-expanded={!isCollapsed}
                              aria-label={
                                isCollapsed ? `باز کردن ${dept.name}` : `جمع کردن ${dept.name}`
                              }
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition hover:border-blue-300 hover:bg-sky-50 hover:text-blue-900"
                            >
                              {isCollapsed ? (
                                <ChevronDown className="h-4 w-4" />
                              ) : (
                                <ChevronUp className="h-4 w-4" />
                              )}
                            </button>
                          </Tooltip>
                        </div>
                      </div>

                      {isCollapsed ? (
                        <div className="mt-3 border-t border-slate-100 pt-2.5">
                          {previewMembers.length === 0 ? (
                            <p className="text-[11px] text-slate-400">
                              عضوی به این واحد اختصاص نیافته است.
                            </p>
                          ) : (
                            <div className="space-y-1.5">
                              {previewMembers.map((emp) => {
                                const membership = emp.memberships.find(
                                  (m) => m.departmentId === dept.id,
                                );
                                return (
                                  <button
                                    key={emp.id}
                                    type="button"
                                    onClick={() => onOpenEmployeeProfile(emp.id)}
                                    className="flex w-full items-center gap-2 rounded-xl bg-slate-50/80 px-2.5 py-1.5 text-right transition hover:bg-sky-50"
                                  >
                                    <Avatar
                                      initials={emp.avatarInitials}
                                      styleIndex={emp.avatarStyle}
                                      photoUrl={emp.avatarPhotoUrl}
                                      size="xs"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="truncate text-[11px] font-bold text-slate-900">
                                        {emp.fullName}
                                      </div>
                                      <div className="truncate text-[10px] text-slate-500">
                                        {membership?.roleTitle ?? emp.primaryTitle}
                                      </div>
                                    </div>
                                  </button>
                                );
                              })}
                              {extraMembersCount > 0 && (
                                <button
                                  type="button"
                                  onClick={() => toggleDeptCollapse(dept.id)}
                                  className="inline-flex items-center rounded-full bg-sky-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-900 transition hover:bg-sky-100"
                                >
                                  +{toPersianDigits(extraMembersCount)} نفر دیگر
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <>
                          <p className="mt-2.5 text-xs leading-5 text-slate-600">
                            {dept.description}
                          </p>

                          {head && (
                            <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-slate-50 p-2.5 transition hover:bg-sky-50">
                              <button
                                type="button"
                                onClick={() => onOpenEmployeeProfile(head.id)}
                                className="flex min-w-0 flex-1 items-center gap-2.5 text-right"
                              >
                                <Avatar
                                  initials={head.avatarInitials}
                                  styleIndex={head.avatarStyle}
                                  photoUrl={head.avatarPhotoUrl}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <div className="text-[10px] font-semibold text-slate-400">
                                    مسئول دپارتمان
                                  </div>
                                  <div className="truncate text-xs font-bold text-slate-900">
                                    {head.fullName}
                                  </div>
                                </div>
                              </button>
                              {canManage && (
                                <button
                                  type="button"
                                  onClick={() => openEditEmployee(head)}
                                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white hover:text-blue-900"
                                  aria-label="ویرایش مسئول دپارتمان"
                                >
                                  <Edit3 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          )}

                          <div className="mt-4 flex-1 border-t border-slate-100 pt-3">
                            <div className="mb-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                              <span className="inline-flex items-center gap-1 font-semibold">
                                <Users className="h-3.5 w-3.5" />
                                {head ? 'سایر اعضای فعال' : 'اعضای فعال'} (
                                {toPersianDigits(otherMembers.length)})
                              </span>
                              {canManage && (
                                <button
                                  type="button"
                                  onClick={() => openAddEmployee(dept)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2 py-1 text-[10px] font-bold text-blue-900 transition hover:bg-sky-100"
                                >
                                  <UserPlus className="h-3 w-3" />
                                  افزودن همکار
                                </button>
                              )}
                            </div>

                            {otherMembers.length === 0 ? (
                              <p className="text-[11px] text-slate-400">
                                {head
                                  ? 'در حال حاضر عضو دیگری در این دپارتمان ثبت نشده است.'
                                  : 'عضوی به این دپارتمان اختصاص نیافته است.'}
                              </p>
                            ) : (
                              <div className="space-y-2">
                                {otherMembers.map((emp) => {
                                  const membership = emp.memberships.find(
                                    (m) => m.departmentId === dept.id,
                                  );
                                  const isMultiCompany = emp.memberships.length > 1;
                                  return (
                                    <div
                                      key={emp.id}
                                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 px-2.5 py-2 transition hover:border-sky-200 hover:bg-sky-50/40"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => onOpenEmployeeProfile(emp.id)}
                                        className="flex min-w-0 flex-1 items-center gap-2.5 text-right"
                                      >
                                        <Avatar
                                          initials={emp.avatarInitials}
                                          styleIndex={emp.avatarStyle}
                                          photoUrl={emp.avatarPhotoUrl}
                                          size="xs"
                                        />
                                        <div className="min-w-0">
                                          <div className="flex items-center gap-1.5">
                                            <span className="truncate text-xs font-bold text-slate-900">
                                              {emp.fullName}
                                            </span>
                                            {isMultiCompany && (
                                              <span
                                                title="فعال در بیش از یک شرکت تابعه"
                                                className="rounded bg-amber-100 px-1 py-0.5 text-[9px] font-bold text-amber-800"
                                              >
                                                {toPersianDigits(emp.memberships.length)} شرکت
                                              </span>
                                            )}
                                          </div>
                                          <div className="truncate text-[10px] text-slate-500">
                                            {membership?.roleTitle ?? emp.primaryTitle}
                                          </div>
                                        </div>
                                      </button>
                                      {canManage && (
                                        <div className="flex shrink-0 items-center gap-0.5">
                                          <button
                                            type="button"
                                            onClick={() => openEditEmployee(emp)}
                                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-blue-900"
                                            aria-label="ویرایش عضو"
                                          >
                                            <Edit3 className="h-3 w-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleRemoveFromDept(emp, dept)}
                                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-orange-50 hover:text-orange-700"
                                            title="حذف از این واحد"
                                            aria-label="حذف از این واحد"
                                          >
                                            <UserMinus className="h-3 w-3" />
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Department Modal */}
      <Modal
        isOpen={deptModalOpen}
        onClose={() => setDeptModalOpen(false)}
        title={editingDeptId ? 'ویرایش دپارتمان' : 'افزودن دپارتمان جدید'}
        subtitle="مدیریت ساختار استاندارد صنعت دارو"
      >
        <form onSubmit={handleDeptSubmit} className="space-y-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                نام دپارتمان
              </label>
              <input
                type="text"
                value={deptForm.name}
                onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                placeholder="مثلاً تضمین کیفیت (QA)"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">کد واحد</label>
              <input
                type="text"
                dir="ltr"
                value={deptForm.code}
                onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                placeholder="AD-QA"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                مسئول دپارتمان
              </label>
              <select
                value={deptForm.headEmployeeId ?? ''}
                onChange={(e) =>
                  setDeptForm({ ...deptForm, headEmployeeId: e.target.value || null })
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none"
              >
                <option value="">انتخاب نشده</option>
                {db.employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                واحد بالادست
              </label>
              <select
                value={deptForm.parentDepartmentId ?? ''}
                onChange={(e) =>
                  setDeptForm({ ...deptForm, parentDepartmentId: e.target.value || null })
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none"
              >
                <option value="">سطح اول (بدون والد)</option>
                {companyDepts
                  .filter((d) => d.id !== editingDeptId)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              شرح ماموریت واحد
            </label>
            <textarea
              rows={3}
              value={deptForm.description}
              onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          {deptError && (
            <p className="rounded-xl bg-orange-50 px-3 py-2 text-xs text-orange-800">{deptError}</p>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setDeptModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-blue-900"
            >
              ذخیره دپارتمان
            </button>
          </div>
        </form>
      </Modal>

      {/* Employee Modal (with Multi-Company Memberships) */}
      <Modal
        isOpen={empModalOpen}
        onClose={() => setEmpModalOpen(false)}
        title={editingEmpId ? 'ویرایش پروفایل و عضویت‌های شرکتی' : 'افزودن همکار جدید'}
        subtitle="یک رکورد واحد که می‌تواند همزمان در چند شرکت تابعه فعال باشد"
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleEmpSubmit} className="space-y-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                نام و نام خانوادگی
              </label>
              <input
                type="text"
                value={empForm.fullName}
                onChange={(e) => {
                  const nextName = e.target.value;
                  const existingHandles = db.employees.map((item) => item.handle);
                  setEmpForm((prev) => ({
                    ...prev,
                    fullName: nextName,
                    handle:
                      !editingEmpId && !handleManuallyEdited && nextName.trim().length >= 2
                        ? generateUniqueHandle(nextName, existingHandles)
                        : prev.handle,
                  }));
                }}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">نام کاربری (@handle)</label>
                <button
                  type="button"
                  onClick={() => {
                    const existingHandles = db.employees
                      .filter((item) => item.id !== editingEmpId)
                      .map((item) => item.handle);
                    const auto = generateUniqueHandle(empForm.fullName || 'user', existingHandles);
                    setHandleManuallyEdited(false);
                    setEmpForm((prev) => ({ ...prev, handle: auto }));
                  }}
                  className="inline-flex items-center gap-0.5 text-[10px] font-bold text-blue-900 hover:underline"
                >
                  <Sparkles className="h-2.5 w-2.5" />
                  تولید خودکار
                </button>
              </div>
              <input
                type="text"
                dir="ltr"
                value={empForm.handle}
                onChange={(e) => {
                  setHandleManuallyEdited(true);
                  setEmpForm({ ...empForm, handle: e.target.value });
                }}
                placeholder="a.rezaei"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left font-mono text-xs outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                عنوان شغلی اصلی
              </label>
              <input
                type="text"
                value={empForm.primaryTitle}
                onChange={(e) => setEmpForm({ ...empForm, primaryTitle: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                ایمیل سازمانی
              </label>
              <input
                type="email"
                dir="ltr"
                value={empForm.email}
                onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                placeholder="name@avin-pharma.example"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                تلفن همراه (موبایل)
              </label>
              <input
                type="tel"
                dir="ltr"
                value={empForm.mobilePhone ?? ''}
                onChange={(e) => setEmpForm({ ...empForm, mobilePhone: e.target.value })}
                placeholder="09120001234"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs tabular-nums outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">داخلی</label>
              <input
                type="text"
                value={empForm.phoneExt}
                onChange={(e) => setEmpForm({ ...empForm, phoneExt: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs tabular-nums outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">سن</label>
              <input
                type="number"
                value={empForm.age}
                onChange={(e) => setEmpForm({ ...empForm, age: Number(e.target.value) })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs tabular-nums outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                تماس مستقیم (اختیاری)
              </label>
              <input
                type="text"
                dir="ltr"
                value={empForm.directPhone ?? ''}
                onChange={(e) => setEmpForm({ ...empForm, directPhone: e.target.value })}
                placeholder="021-88001234"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs tabular-nums outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                موقعیت دفتر / طبقه
              </label>
              <input
                type="text"
                value={empForm.officeLocation ?? ''}
                onChange={(e) => setEmpForm({ ...empForm, officeLocation: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none"
              />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                <span>مدیر مستقیم</span>
                <InfoTooltip
                  text="انتخاب تأییدکننده مستقیم درخواست‌های مرخصی و مأموریت این همکار"
                  align="start"
                />
              </label>
              <select
                value={empForm.managerId ?? ''}
                onChange={(e) => setEmpForm({ ...empForm, managerId: e.target.value || null })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none"
              >
                <option value="">تعیین نشده</option>
                {db.employees
                  .filter((e) => e.id !== editingEmpId)
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.fullName}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">مهارت‌ها</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTag('skills', skillInput);
                    }
                  }}
                  placeholder="مثلاً GMP یا اکسل پیشرفته"
                  className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => addTag('skills', skillInput)}
                  aria-label="افزودن مهارت"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white transition hover:bg-blue-900"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              {(empForm.skills?.length ?? 0) > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {empForm.skills?.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-900 ring-1 ring-sky-200"
                    >
                      <span>{tag}</span>
                      <button
                        type="button"
                        onClick={() => removeTag('skills', tag)}
                        className="text-blue-700 hover:text-red-600"
                        aria-label={`حذف ${tag}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">زبان‌ها</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={languageInput}
                  onChange={(e) => setLanguageInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTag('languages', languageInput);
                    }
                  }}
                  placeholder="مثلاً انگلیسی یا آلمانی"
                  className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => addTag('languages', languageInput)}
                  aria-label="افزودن زبان"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white transition hover:bg-blue-900"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              {(empForm.languages?.length ?? 0) > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {empForm.languages?.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800 ring-1 ring-slate-200"
                    >
                      <span>{tag}</span>
                      <button
                        type="button"
                        onClick={() => removeTag('languages', tag)}
                        className="text-slate-500 hover:text-red-600"
                        aria-label={`حذف ${tag}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">سطح دسترسی</label>
              <select
                value={empForm.systemRole}
                onChange={(e) => setEmpForm({ ...empForm, systemRole: e.target.value as UserRole })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none"
              >
                {(Object.keys(ROLE_LABELS) as UserRole[])
                  .filter((role) => canAssignRole(activeRole, role) || role === empForm.systemRole)
                  .map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                تاریخ شروع همکاری (شمسی)
              </label>
              <input
                type="text"
                dir="ltr"
                value={joinDateJalali}
                onChange={(e) => setJoinDateJalali(e.target.value)}
                placeholder="1402/03/01"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left font-mono text-xs tabular-nums outline-none focus:border-blue-900 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">شرح شغل رسمی</label>
            <textarea
              rows={2}
              value={empForm.officialJobDescription}
              onChange={(e) => setEmpForm({ ...empForm, officialJobDescription: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none focus:border-blue-900 focus:bg-white"
            />
          </div>

          {/* Multi-company tags */}
          <div
            id="emp-memberships-section"
            className="scroll-mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">
                عضویت‌ها در شرکت‌های تابعه (بر اساس فعالیت واقعی)
              </span>
              <button
                type="button"
                onClick={addMembershipRow}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-blue-900 ring-1 ring-slate-200 hover:bg-sky-50"
              >
                <Plus className="h-3 w-3" />
                افزودن فعالیت در شرکت دیگر
              </button>
            </div>

            <div className="space-y-2.5">
              {empForm.memberships.map((m, idx) => {
                const deptsForCompany = db.departments.filter((d) => d.companyId === m.companyId);
                return (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                        شرکت *
                      </label>
                      <select
                        value={m.companyId}
                        onChange={(e) => {
                          const nextCompany = e.target.value as CompanyId;
                          const firstDept = db.departments.find((d) => d.companyId === nextCompany);
                          setEmpForm((prev) => ({
                            ...prev,
                            memberships: prev.memberships.map((row, i) =>
                              i === idx
                                ? {
                                    ...row,
                                    companyId: nextCompany,
                                    departmentId: firstDept?.id ?? '',
                                  }
                                : row,
                            ),
                          }));
                        }}
                        className="h-9 w-full rounded-lg border border-slate-200 px-2 text-xs"
                      >
                        {db.companies.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nameFa}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-4">
                      <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                        واحد *
                      </label>
                      <select
                        required
                        value={m.departmentId}
                        onChange={(e) =>
                          setEmpForm((prev) => ({
                            ...prev,
                            memberships: prev.memberships.map((row, i) =>
                              i === idx ? { ...row, departmentId: e.target.value } : row,
                            ),
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 px-2 text-xs"
                      >
                        <option value="">انتخاب دپارتمان...</option>
                        {deptsForCompany.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-4">
                      <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                        سمت در این واحد *
                      </label>
                      <input
                        type="text"
                        value={m.roleTitle}
                        onChange={(e) =>
                          setEmpForm((prev) => ({
                            ...prev,
                            memberships: prev.memberships.map((row, i) =>
                              i === idx ? { ...row, roleTitle: e.target.value } : row,
                            ),
                          }))
                        }
                        placeholder="سمت در این شرکت"
                        className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs"
                      />
                    </div>

                    <div className="flex items-end justify-end sm:col-span-1">
                      <button
                        type="button"
                        disabled={empForm.memberships.length <= 1}
                        onClick={() =>
                          setEmpForm((prev) => {
                            const next = prev.memberships.filter((_, i) => i !== idx);
                            if (next.length > 0 && !next.some((r) => r.isPrimary)) {
                              next[0] = { ...next[0], isPrimary: true };
                            }
                            return { ...prev, memberships: next };
                          })
                        }
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-orange-50 hover:text-orange-700 disabled:opacity-30"
                        aria-label="حذف عضویت"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-600 sm:col-span-12">
                      <input
                        type="radio"
                        name="primary-membership"
                        checked={m.isPrimary}
                        onChange={() =>
                          setEmpForm((prev) => ({
                            ...prev,
                            memberships: prev.memberships.map((row, i) => ({
                              ...row,
                              isPrimary: i === idx,
                            })),
                          }))
                        }
                        className="h-3.5 w-3.5 accent-blue-900"
                      />
                      <span>فعالیت اصلی همکار در این شرکت</span>
                    </label>
                  </div>
                );
              })}
            </div>
          </div>

          {empError && (
            <p className="rounded-xl bg-orange-50 px-3 py-2 text-xs text-orange-800">{empError}</p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
            {editingEmpId ? (
              <button
                type="button"
                onClick={() => setDeleteEmpTarget(editingEmpId)}
                className="rounded-xl bg-orange-50 px-4 py-2 text-xs font-bold text-orange-700 hover:bg-orange-100"
              >
                حذف عضو از گروه
              </button>
            ) : (
              <div />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEmpModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-blue-900"
              >
                ذخیره عضو
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteDeptTarget)}
        title="حذف دپارتمان"
        message={`آیا از حذف دپارتمان «${deleteDeptTarget?.name ?? ''}» مطمئن هستید؟ در صورت وجود عضو یا زیرمجموعه، حذف انجام نخواهد شد.`}
        confirmLabel="حذف دپارتمان"
        onCancel={() => setDeleteDeptTarget(null)}
        onConfirm={confirmDeleteDept}
      />

      <ConfirmDialog
        isOpen={Boolean(removeMemberTarget)}
        title="حذف عضو از واحد سازمانی"
        message={`آیا از حذف «${removeMemberTarget?.emp.fullName ?? ''}» از واحد «${removeMemberTarget?.dept.name ?? ''}» مطمئن هستید؟`}
        confirmLabel="حذف از واحد"
        onCancel={() => setRemoveMemberTarget(null)}
        onConfirm={confirmRemoveFromDept}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteEmpTarget)}
        title="حذف عضو از گروه"
        message={`آیا از حذف کامل «${db.employees.find((e) => e.id === deleteEmpTarget)?.fullName ?? ''}» از سامانه مطمئن هستید؟`}
        confirmLabel="حذف همکار"
        onCancel={() => setDeleteEmpTarget(null)}
        onConfirm={() => {
          if (!deleteEmpTarget) return;
          try {
            orgService.deleteEmployee(deleteEmpTarget, currentUserId);
            setEmpModalOpen(false);
            onNotify('همکار از گروه حذف شد.');
          } catch (err) {
            setEmpError(err instanceof Error ? err.message : 'امکان حذف این همکار وجود ندارد.');
            onNotify(err instanceof Error ? err.message : 'امکان حذف این همکار وجود ندارد.');
          }
          setDeleteEmpTarget(null);
        }}
      />
    </div>
  );
}

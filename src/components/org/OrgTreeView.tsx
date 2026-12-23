import { useMemo } from 'react';
import { getCompanyBrand } from '../../data/brandConfig';
import type { Company, CompanyId, Employee } from '../../types';
import { Avatar } from '../ui/Avatar';

interface OrgTreeViewProps {
  employees: Employee[];
  companies: Company[];
  activeCompanyId: CompanyId;
  onOpenEmployeeProfile: (employeeId: string) => void;
}

interface TreeNode {
  employee: Employee;
  children: TreeNode[];
}

export function OrgTreeView({
  employees,
  companies,
  activeCompanyId,
  onOpenEmployeeProfile,
}: OrgTreeViewProps) {
  const roots = useMemo<TreeNode[]>(() => {
    const companyEmployees = employees.filter((e) =>
      e.memberships.some((m) => m.companyId === activeCompanyId),
    );
    const pool = companyEmployees.length > 0 ? companyEmployees : employees;
    const poolIds = new Set(pool.map((e) => e.id));
    const childrenByManager = new Map<string, Employee[]>();

    for (const emp of pool) {
      if (emp.managerId && poolIds.has(emp.managerId) && emp.managerId !== emp.id) {
        const list = childrenByManager.get(emp.managerId) ?? [];
        list.push(emp);
        childrenByManager.set(emp.managerId, list);
      }
    }

    const rootEmployees = pool.filter(
      (e) => !e.managerId || !poolIds.has(e.managerId) || e.managerId === e.id,
    );

    // Cycle-safe recursive builder
    const buildNode = (emp: Employee, path: Set<string>): TreeNode => {
      const nextPath = new Set(path);
      nextPath.add(emp.id);
      const kids = (childrenByManager.get(emp.id) ?? []).filter((k) => !nextPath.has(k.id));
      return {
        employee: emp,
        children: kids.map((k) => buildNode(k, nextPath)),
      };
    };

    // Fallback if a manager cycle leaves zero natural roots
    const effectiveRoots = rootEmployees.length > 0 ? rootEmployees : pool.slice(0, 1);
    return effectiveRoots.map((emp) => buildNode(emp, new Set()));
  }, [employees, activeCompanyId]);

  const renderNode = (node: TreeNode, isRoot = false) => {
    const { employee, children } = node;
    const primaryMembership =
      employee.memberships.find((m) => m.companyId === activeCompanyId) ??
      employee.memberships.find((m) => m.isPrimary) ??
      employee.memberships[0];
    const brand = getCompanyBrand(primaryMembership?.companyId ?? activeCompanyId, companies);

    return (
      <li key={employee.id} className="relative flex flex-col items-center px-2">
        <button
          type="button"
          onClick={() => onOpenEmployeeProfile(employee.id)}
          className={`group relative flex w-48 flex-col items-center rounded-2xl border bg-white p-3.5 text-center shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-md ${
            isRoot
              ? 'border-slate-900 bg-gradient-to-b from-slate-900 to-blue-950 text-white'
              : 'border-slate-200 text-slate-900'
          }`}
        >
          <Avatar
            initials={employee.avatarInitials}
            styleIndex={employee.avatarStyle}
            photoUrl={employee.avatarPhotoUrl}
            size="md"
            className={isRoot ? 'ring-2 ring-white/30' : 'ring-2 ring-slate-100'}
          />
          <div
            className={`mt-2.5 w-full truncate text-xs font-bold ${
              isRoot ? 'text-white' : 'text-slate-900 group-hover:text-blue-900'
            }`}
          >
            {employee.fullName}
          </div>
          <div
            className={`mt-0.5 w-full truncate text-[10px] ${
              isRoot ? 'text-sky-200' : 'text-slate-500'
            }`}
          >
            {primaryMembership?.roleTitle ?? employee.primaryTitle}
          </div>
          <span
            className={`mt-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
              isRoot ? 'border-white/20 bg-white/10 text-sky-100' : brand.badgeSoftClass
            }`}
          >
            {brand.shortName}
          </span>
        </button>

        {children.length > 0 && (
          <>
            {/* Vertical connector down from parent */}
            <div className="h-6 w-px bg-slate-300" aria-hidden="true" />
            <ul className="relative flex flex-row items-start justify-center">
              {children.map((child, idx) => (
                <div key={child.employee.id} className="relative flex flex-col items-center">
                  {/* Horizontal connector bar across siblings */}
                  {children.length > 1 && (
                    <div aria-hidden="true" className="flex h-px w-full items-center">
                      <div
                        className={`h-px flex-1 ${idx === 0 ? 'bg-transparent' : 'bg-slate-300'}`}
                      />
                      <div
                        className={`h-px flex-1 ${
                          idx === children.length - 1 ? 'bg-transparent' : 'bg-slate-300'
                        }`}
                      />
                    </div>
                  )}
                  {/* Vertical stub down into child */}
                  <div className="h-5 w-px bg-slate-300" aria-hidden="true" />
                  {renderNode(child)}
                </div>
              ))}
            </ul>
          </>
        )}
      </li>
    );
  };

  if (roots.length === 0) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
        هیچ عضوی برای نمایش در درخت سازمانی این شرکت ثبت نشده است.
      </div>
    );
  }

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            نمودار درختی گزارش‌دهی — {getCompanyBrand(activeCompanyId, companies).nameFa}
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-500">
            برای مشاهده پروفایل و اطلاعات تماس، روی هر گره کلیک کنید.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-semibold text-slate-600">
          قابل اسکرول افقی
        </span>
      </div>

      <div className="overflow-x-auto pb-4">
        <ul className="flex min-w-max items-start justify-center gap-6 px-4 pt-2">
          {roots.map((root) => renderNode(root, true))}
        </ul>
      </div>
    </section>
  );
}

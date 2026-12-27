import { useMemo, useState } from 'react';
import { Search, ShieldCheck } from 'lucide-react';
import type { Employee, UserRole } from '../../types';
import { orgService } from '../../services/orgService';
import { hasPermission, OVERRIDEABLE_PERMISSIONS, ROLE_LABELS } from '../../utils/permissions';
import { normalizePersianName } from '../../utils/textNormalize';
import { Avatar } from '../ui/Avatar';
import { Modal } from '../ui/Modal';

interface PermissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: Employee[];
  activeRole: UserRole;
  onNotify: (msg: string) => void;
}

export function PermissionsModal({
  isOpen,
  onClose,
  employees,
  activeRole,
  onNotify,
}: PermissionsModalProps) {
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredEmployees = useMemo(() => {
    const q = normalizePersianName(searchQuery).toLowerCase();
    if (!q) return employees;
    return employees.filter((emp) => normalizePersianName(emp.fullName).toLowerCase().includes(q));
  }, [employees, searchQuery]);

  const handleToggle = (
    emp: Employee,
    permissionKey: (typeof OVERRIDEABLE_PERMISSIONS)[number]['key'],
    currentValue: boolean,
  ) => {
    try {
      orgService.setEmployeePermissionOverride(emp.id, permissionKey, !currentValue, activeRole);
      setError('');
      onNotify(`دسترسی‌های «${emp.fullName}» به‌روزرسانی شد.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'امکان تغییر این دسترسی وجود ندارد.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="مدیریت دسترسی‌ها (ماتریس RBAC)"
      subtitle="اعطا یا لغو اختصاصی دسترسی برای هر همکار روی تنظیمات پیش‌فرض نقش"
      maxWidthClass="max-w-5xl"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-2.5 text-xs text-blue-950">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-900" />
          <span>
            تغییر هر کلید، دسترسی آن همکار را بلافاصله در منو و بخش‌های مختلف پورتال فعال یا غیرفعال
            می‌کند.
          </span>
        </div>

        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجوی نام همکار..."
            aria-label="جستجوی نام همکار"
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 text-xs text-slate-900 outline-none transition focus:border-blue-900 focus:bg-white"
          />
        </div>

        {error && (
          <p className="rounded-xl bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 ring-1 ring-red-200">
            {error}
          </p>
        )}

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-right text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="sticky right-0 z-10 bg-slate-50 px-3.5 py-3 font-bold">همکار</th>
                  {OVERRIDEABLE_PERMISSIONS.map((perm) => (
                    <th key={perm.key} className="px-2 py-3 text-center text-[11px] font-bold">
                      {perm.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEmployees.length === 0 ? (
                  <tr>
                    <td
                      colSpan={OVERRIDEABLE_PERMISSIONS.length + 1}
                      className="px-4 py-8 text-center text-xs text-slate-400"
                    >
                      همکاری با این نام یافت نشد.
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50/70">
                      <td className="sticky right-0 bg-white px-3.5 py-2.5">
                        <div className="flex items-center gap-2">
                          <Avatar
                            initials={emp.avatarInitials}
                            styleIndex={emp.avatarStyle}
                            photoUrl={emp.avatarPhotoUrl}
                            size="xs"
                          />
                          <div className="min-w-0">
                            <div className="truncate font-bold text-slate-900">{emp.fullName}</div>
                            <div className="text-[10px] text-slate-500">
                              {ROLE_LABELS[emp.systemRole]}
                            </div>
                          </div>
                        </div>
                      </td>
                      {OVERRIDEABLE_PERMISSIONS.map((perm) => {
                        const enabled = hasPermission(
                          emp.systemRole,
                          perm.key,
                          emp.permissionOverrides,
                        );
                        return (
                          <td key={perm.key} className="px-2 py-2.5 text-center">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={enabled}
                              aria-label={`${perm.label} برای ${emp.fullName}`}
                              onClick={() => handleToggle(emp, perm.key, enabled)}
                              className={`relative inline-flex h-5 w-9 cursor-pointer items-center rounded-full transition ${
                                enabled ? 'bg-blue-900' : 'bg-slate-300'
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition ${
                                  enabled ? '-translate-x-4.5' : '-translate-x-1'
                                }`}
                              />
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Modal>
  );
}

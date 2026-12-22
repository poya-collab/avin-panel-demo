import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, BarChart3, X } from 'lucide-react';
import type { CompanyId, PortalDatabase, RouteId } from '../../types';
import { getCompanyBrand } from '../../data/brandConfig';
import { lockBodyScroll } from '../../utils/bodyScrollLock';
import { HrAnalyticsCharts } from '../analytics/HrAnalyticsCharts';

interface HrAnalyticsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  db: PortalDatabase;
  activeCompanyId: CompanyId | 'all';
  onNavigateOrgChart: (
    companyId: CompanyId | 'all',
    route: RouteId,
    focusAnalytics?: boolean,
  ) => void;
}

export function HrAnalyticsDrawer({
  isOpen,
  onClose,
  db,
  activeCompanyId,
  onNavigateOrgChart,
}: HrAnalyticsDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    return lockBodyScroll();
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="تحلیل سرمایه انسانی"
    >
      <div
        className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl animate-drawer-rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-slate-900 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <BarChart3 className="h-4 w-4 text-emerald-300" />
            </div>
            <div>
              <h3 className="text-sm font-bold">تحلیل ساختار تیم و منابع انسانی</h3>
              <p className="text-[11px] text-slate-300">
                {activeCompanyId === 'all'
                  ? 'نمای تلفیقی هلدینگ اوین'
                  : getCompanyBrand(activeCompanyId, db.companies).nameFa}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label="بستن"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
          <HrAnalyticsCharts
            db={db}
            activeCompanyId={activeCompanyId}
            layout="drawer"
            onSelectCompany={(companyId) => {
              onNavigateOrgChart(companyId, 'org-chart', false);
              onClose();
            }}
          />
        </div>

        <div className="border-t border-slate-200 bg-slate-50 p-4">
          <button
            type="button"
            onClick={() => {
              onNavigateOrgChart(activeCompanyId, 'org-chart', true);
              onClose();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-blue-900"
          >
            <span>مشاهده کامل در چارت سازمانی</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

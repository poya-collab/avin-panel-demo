import type { DrugRecord } from '../types';
import { daysUntilJalali } from './jalali';

export type LicenseExpirySeverity = 'critical' | 'warning';

export interface LicenseExpiryStats {
  criticalCount: number; // <= 90 days (or already expired)
  warningCount: number; // 91..180 days
  totalExpiringCount: number;
  byDrugId: Map<string, { daysLeft: number; severity: LicenseExpirySeverity }>;
}

/**
 * Classifies pharmaceutical license expiry windows:
 * - critical: <= 90 days remaining (including overdue)
 * - warning: 91 to 180 days remaining
 */
export function getLicenseExpiryStats(drugs: DrugRecord[]): LicenseExpiryStats {
  const byDrugId = new Map<string, { daysLeft: number; severity: LicenseExpirySeverity }>();
  let criticalCount = 0;
  let warningCount = 0;

  for (const drug of drugs) {
    const daysLeft = daysUntilJalali(drug.expiryJalali);
    if (daysLeft === null || daysLeft > 180) continue;
    const severity: LicenseExpirySeverity = daysLeft <= 90 ? 'critical' : 'warning';
    byDrugId.set(drug.id, { daysLeft, severity });
    if (severity === 'critical') criticalCount += 1;
    else warningCount += 1;
  }

  return {
    criticalCount,
    warningCount,
    totalExpiringCount: criticalCount + warningCount,
    byDrugId,
  };
}

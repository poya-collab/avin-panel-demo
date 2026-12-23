import type { DrugRecord, UserRole } from '../types';
import { canManagePortfolio, type PermissionOverrides } from '../utils/permissions';
import { generateId } from '../utils/persian';
import { drugRecordSchema, type DrugRecordInput } from '../utils/schemas';
import { dataStore } from './dataStore';

export const portfolioService = {
  addDrug(
    input: DrugRecordInput,
    activeRole: UserRole,
    overrides?: PermissionOverrides,
  ): DrugRecord {
    if (!canManagePortfolio(activeRole, overrides)) {
      throw new Error('فقط مدیر سیستم و مدیر ارشد مجاز به ثبت محصول دارویی جدید هستند.');
    }
    const parsed = drugRecordSchema.parse(input);
    const created: DrugRecord = {
      id: generateId('drg'),
      ...parsed,
    };
    dataStore.update((db) => ({
      ...db,
      drugPortfolio: [created, ...db.drugPortfolio],
    }));
    return created;
  },

  updateDrug(
    id: string,
    input: DrugRecordInput,
    activeRole: UserRole,
    overrides?: PermissionOverrides,
  ): DrugRecord {
    if (!canManagePortfolio(activeRole, overrides)) {
      throw new Error('شما مجوز ویرایش سبد دارویی را ندارید.');
    }
    const parsed = drugRecordSchema.parse(input);
    const updated: DrugRecord = { id, ...parsed };
    dataStore.update((db) => ({
      ...db,
      drugPortfolio: db.drugPortfolio.map((d) => (d.id === id ? updated : d)),
    }));
    return updated;
  },

  deleteDrug(id: string, activeRole: UserRole, overrides?: PermissionOverrides): void {
    if (!canManagePortfolio(activeRole, overrides)) {
      throw new Error('شما مجوز حذف محصول از سبد دارویی را ندارید.');
    }
    dataStore.update((db) => ({
      ...db,
      drugPortfolio: db.drugPortfolio.filter((d) => d.id !== id),
    }));
  },
};

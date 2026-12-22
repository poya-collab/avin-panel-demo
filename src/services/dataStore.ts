import { createSeedDatabase } from '../data/seed';
import type { PortalDatabase } from '../types';
import { readStorage, writeStorage } from '../utils/storage';

const STORAGE_KEY = 'avin_pharma_portal_db_v1';

type Listener = (db: PortalDatabase) => void;

/**
 * Data Access Store (Phase 1 — localStorage persistence)
 *
 * In Phase 2, swap the methods inside `src/services/*Service.ts` to call
 * authenticated REST endpoints (PostgreSQL backend) while keeping the UI
 * components completely unchanged.
 */
class PortalDataStore {
  private db: PortalDatabase;
  private listeners: Set<Listener> = new Set();

  constructor() {
    const seed = createSeedDatabase();
    const persisted = readStorage<PortalDatabase | null>(STORAGE_KEY, null);
    if (persisted && persisted.version === seed.version && Array.isArray(persisted.employees)) {
      this.db = persisted;
    } else {
      this.db = seed;
      writeStorage(STORAGE_KEY, seed);
    }
  }

  getState(): PortalDatabase {
    return this.db;
  }

  update(updater: (current: PortalDatabase) => PortalDatabase): PortalDatabase {
    this.db = updater(this.db);
    writeStorage(STORAGE_KEY, this.db);
    this.listeners.forEach((listener) => listener(this.db));
    return this.db;
  }

  resetPortalData(): PortalDatabase {
    const fresh = createSeedDatabase();
    this.db = fresh;
    writeStorage(STORAGE_KEY, fresh);
    this.listeners.forEach((listener) => listener(this.db));
    return this.db;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const dataStore = new PortalDataStore();

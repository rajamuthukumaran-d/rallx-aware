import React, { createContext, useContext, useEffect, useState } from 'react';
import { seedDefaults } from './seeds';
import * as repo from './categoryRepository';
import type { Category } from './schema';

interface CategoryContextValue {
  cats: Category[];
  defaultCatId: number | null;
  addCat: (data: { name: string; icon: string; color: string; defaultRating?: number }) => Promise<void>;
  updateCat: (id: number, data: Partial<{ name: string; icon: string; color: string; defaultRating: number; sortOrder: number }>) => Promise<void>;
  removeCat: (id: number) => Promise<void>;
  migrateCat: (fromId: number, toId: number) => Promise<void>;
  setDefault: (id: number) => Promise<void>;
  clearDefault: () => Promise<void>;
  reorder: (orderedIds: number[]) => Promise<void>;
}

const CategoryContext = createContext<CategoryContextValue | null>(null);

export function CategoryProvider({ children }: { children: React.ReactNode }) {
  const [cats, setCats] = useState<Category[]>([]);

  useEffect(() => {
    (async () => {
      await seedDefaults();
      setCats(await repo.getAll());
    })();
  }, []);

  const addCat: CategoryContextValue['addCat'] = async (data) => {
    const newCat = await repo.insert({ ...data, sortOrder: cats.length });
    if (newCat) setCats((prev) => [...prev, newCat]);
  };

  const updateCat: CategoryContextValue['updateCat'] = async (id, data) => {
    await repo.update(id, data);
    setCats((prev) => prev.map((c) => (c.id === id ? { ...c, ...data } : c)));
  };

  const removeCat: CategoryContextValue['removeCat'] = async (id) => {
    await repo.remove(id);
    setCats((prev) => prev.filter((c) => c.id !== id));
  };

  const migrateCat: CategoryContextValue['migrateCat'] = async (fromId, toId) => {
    await repo.migrateCat(fromId, toId);
    setCats((prev) => prev.filter((c) => c.id !== fromId));
  };

  const setDefault: CategoryContextValue['setDefault'] = async (id) => {
    await repo.setDefault(id);
    setCats((prev) => prev.map((c) => ({ ...c, isDefault: c.id === id ? 1 : 0 })));
  };

  const clearDefault: CategoryContextValue['clearDefault'] = async () => {
    await repo.clearDefault();
    setCats((prev) => prev.map((c) => ({ ...c, isDefault: 0 })));
  };

  const reorder: CategoryContextValue['reorder'] = async (orderedIds) => {
    await repo.reorder(orderedIds);
    setCats((prev) => {
      const map = Object.fromEntries(prev.map((c) => [c.id, c]));
      return orderedIds.map((id, i) => ({ ...map[id], sortOrder: i }));
    });
  };

  const defaultCatId = cats.find((c) => c.isDefault === 1)?.id ?? null;

  return (
    <CategoryContext.Provider value={{ cats, defaultCatId, addCat, updateCat, removeCat, migrateCat, setDefault, clearDefault, reorder }}>
      {children}
    </CategoryContext.Provider>
  );
}

export function useCategories(): CategoryContextValue {
  const ctx = useContext(CategoryContext);
  if (!ctx) throw new Error('useCategories must be used within CategoryProvider');
  return ctx;
}

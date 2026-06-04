import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const categories = sqliteTable('categories', {
  id:          integer('id').primaryKey({ autoIncrement: true }),
  name:        text('name').notNull().unique(),
  icon:        text('icon').notNull(),
  color:       text('color').notNull(),
  defaultProd: integer('default_productivity').default(3),
  isDefault:   integer('is_default').default(0),
  sortOrder:   integer('sort_order').default(0),
  createdAt:   text('created_at').notNull(),
});

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;

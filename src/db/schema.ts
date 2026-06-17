import { integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const categories = sqliteTable('categories', {
  id:            integer('id').primaryKey({ autoIncrement: true }),
  name:          text('name').notNull().unique(),
  icon:          text('icon').notNull(),
  color:         text('color').notNull(),
  defaultRating: integer('default_rating').default(3),
  isDefault:     integer('is_default').default(0),
  sortOrder:     integer('sort_order').default(0),
  createdAt:     text('created_at').notNull(),
});

export const entries = sqliteTable('entries', {
  id:        integer('id').primaryKey({ autoIncrement: true }),
  note:      text('note'),
  rating:    integer('rating').notNull(),
  entryTime: text('entry_time').notNull(),
  source:    text('source').default('manual').notNull(),
  createdAt: text('created_at').notNull(),
});

export const entryActivities = sqliteTable('entry_activities', {
  id:         integer('id').primaryKey({ autoIncrement: true }),
  entryId:    integer('entry_id').notNull(),
  categoryId: integer('category_id').notNull(),
  ratio:      real('ratio').notNull(),
}, (t) => [
  uniqueIndex('entry_activities_entry_category_uniq').on(t.entryId, t.categoryId),
]);

export const rallxMeta = sqliteTable('rallx_meta', {
  appId:         text('app_id').primaryKey(),
  schemaVersion: integer('schema_version').notNull(),
});

export type Category         = typeof categories.$inferSelect;
export type NewCategory      = typeof categories.$inferInsert;
export type Entry            = typeof entries.$inferSelect;
export type NewEntry         = typeof entries.$inferInsert;
export type EntryActivity    = typeof entryActivities.$inferSelect;
export type NewEntryActivity = typeof entryActivities.$inferInsert;
export type RallxMeta        = typeof rallxMeta.$inferSelect;
export type NewRallxMeta     = typeof rallxMeta.$inferInsert;

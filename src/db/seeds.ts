import { count } from 'drizzle-orm';
import { db } from './client';
import { categories } from './schema';

const DEFAULTS = [
  { name: 'Work',           icon: '💻', color: '#5B8DEF', defaultRating: 5, isDefault: 0, sortOrder: 0  },
  { name: 'Meetings',       icon: '📅', color: '#C77DFF', defaultRating: 3, isDefault: 0, sortOrder: 1  },
  { name: 'Learning',       icon: '📚', color: '#F45B8B', defaultRating: 4, isDefault: 0, sortOrder: 2  },
  { name: 'Exercise',       icon: '🏃', color: '#52C77A', defaultRating: 4, isDefault: 0, sortOrder: 3  },
  { name: 'Administration', icon: '📧', color: '#F2A65A', defaultRating: 2, isDefault: 0, sortOrder: 4  },
  { name: 'Break',          icon: '☕', color: '#9AA0AA', defaultRating: 2, isDefault: 0, sortOrder: 5  },
  { name: 'Movies',         icon: '🍿', color: '#E8B84B', defaultRating: 1, isDefault: 0, sortOrder: 6  },
  { name: 'Series',         icon: '🎬', color: '#FF8A65', defaultRating: 1, isDefault: 0, sortOrder: 7  },
  { name: 'Chores',         icon: '🏠', color: '#7C9EFF', defaultRating: 3, isDefault: 0, sortOrder: 8  },
  { name: 'Gaming',         icon: '🎮', color: '#3DD6C4', defaultRating: 1, isDefault: 0, sortOrder: 9  },
  { name: 'Short videos',   icon: '📱', color: '#F45B8B', defaultRating: 1, isDefault: 0, sortOrder: 10 },
  { name: 'Youtube',        icon: '📺', color: '#FF8A65', defaultRating: 1, isDefault: 0, sortOrder: 11 },
  { name: 'Cooking',        icon: '🍳', color: '#F2A65A', defaultRating: 3, isDefault: 0, sortOrder: 12 },
  { name: 'Social',         icon: '💬', color: '#C77DFF', defaultRating: 3, isDefault: 0, sortOrder: 13 },
  { name: 'Sports',         icon: '⚽', color: '#52C77A', defaultRating: 4, isDefault: 0, sortOrder: 14 },
  { name: 'Grooming',       icon: '🚿', color: '#7C9EFF', defaultRating: 3, isDefault: 0, sortOrder: 15 },
  { name: 'Travel',         icon: '🚗', color: '#E8B84B', defaultRating: 3, isDefault: 0, sortOrder: 16 },
  { name: 'Sleep',          icon: '😴', color: '#7986CB', defaultRating: 3, isDefault: 0, sortOrder: 17 },
  { name: 'Eat',            icon: '🍽️', color: '#FF7043', defaultRating: 3, isDefault: 0, sortOrder: 18 },
  { name: 'Day dreaming',   icon: '💭', color: '#B0BEC5', defaultRating: 2, isDefault: 0, sortOrder: 19 },
];

export async function seedDefaults(): Promise<void> {
  const [row] = await db.select({ count: count() }).from(categories);
  if ((row?.count ?? 0) > 0) return;

  const now = new Date().toISOString();
  await db.insert(categories).values(DEFAULTS.map((d) => ({ ...d, createdAt: now })));
}

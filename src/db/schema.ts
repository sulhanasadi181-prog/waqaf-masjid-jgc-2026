import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const adminUsers = pgTable('admin_users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  email: text('email').notNull().unique(),
  displayName: text('display_name'),
  passwordHash: text('password_hash'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const siteSettings = pgTable('site_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const donationPackages = pgTable('donation_packages', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  amountIdr: bigint('amount_idr', { mode: 'number' }),
  description: text('description').notNull(),
  note: text('note'),
  isActive: boolean('is_active').default(true).notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const donations = pgTable('donations', {
  id: serial('id').primaryKey(),
  packageId: integer('package_id').references(() => donationPackages.id, {
    onDelete: 'set null',
  }),
  donorInitials: text('donor_initials').notNull(),
  internalDonorName: text('internal_donor_name'),
  internalDonorContact: text('internal_donor_contact'),
  channel: text('channel').notNull(), // 'qris' | 'transfer' | 'cash'
  amountIdr: bigint('amount_idr', { mode: 'number' }).notNull(),
  donatedAt: text('donated_at').notNull(), // YYYY-MM-DD
  status: text('status').default('pending').notNull(), // 'pending' | 'verified' | 'rejected'
  isPublished: boolean('is_published').default(false).notNull(),
  proofPath: text('proof_path'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const expenses = pgTable('expenses', {
  id: serial('id').primaryKey(),
  rabDivision: text('rab_division').notNull(),
  description: text('description').notNull(),
  vendorName: text('vendor_name').notNull(),
  invoiceNumber: text('invoice_number'),
  amountIdr: bigint('amount_idr', { mode: 'number' }).notNull(),
  spentAt: text('spent_at').notNull(), // YYYY-MM-DD
  status: text('status').default('draft').notNull(), // 'draft' | 'approved' | 'paid'
  isPublished: boolean('is_published').default(false).notNull(),
  proofPath: text('proof_path'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const progressUpdates = pgTable('progress_updates', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  phaseLabel: text('phase_label').notNull(),
  category: text('category').default('dokumentasi').notNull(),
  completionPct: integer('completion_pct').default(0).notNull(),
  summary: text('summary').notNull(),
  publishedAt: text('published_at').notNull(), // YYYY-MM-DD
  isPublished: boolean('is_published').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const progressMedia = pgTable('progress_media', {
  id: serial('id').primaryKey(),
  updateId: integer('update_id').references(() => progressUpdates.id, {
    onDelete: 'set null',
  }),
  category: text('category').notNull(), // 'paviliun_putra' | 'paviliun_putri' | 'disabilitas' | 'reuse_tank' | 'dokumentasi'
  mediaPath: text('media_path').notNull(),
  caption: text('caption').notNull(),
  mediaType: text('media_type').default('progress').notNull(), // 'before' | 'after' | 'progress'
  sortOrder: integer('sort_order').default(0).notNull(),
  isPublished: boolean('is_published').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const monthlyReports = pgTable('monthly_reports', {
  id: serial('id').primaryKey(),
  periodMonth: text('period_month').notNull().unique(), // YYYY-MM
  title: text('title').notNull(),
  totalIncomeIdr: bigint('total_income_idr', { mode: 'number' }).default(0).notNull(),
  totalExpenseIdr: bigint('total_expense_idr', { mode: 'number' }).default(0).notNull(),
  summary: text('summary'),
  reportPath: text('report_path'),
  publishedAt: text('published_at'),
  isPublished: boolean('is_published').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorUid: text('actor_uid').notNull(),
  actorEmail: text('actor_email').notNull(),
  tableName: text('table_name').notNull(),
  recordId: text('record_id').notNull(),
  action: text('action').notNull(),
  diffJson: text('diff_json'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const donationsRelations = relations(donations, ({ one }) => ({
  pkg: one(donationPackages, {
    fields: [donations.packageId],
    references: [donationPackages.id],
  }),
}));

export const progressUpdatesRelations = relations(progressUpdates, ({ many }) => ({
  media: many(progressMedia),
}));

export const progressMediaRelations = relations(progressMedia, ({ one }) => ({
  update: one(progressUpdates, {
    fields: [progressMedia.updateId],
    references: [progressUpdates.id],
  }),
}));

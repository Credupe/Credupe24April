/**
 * Credupe D1 schema (Drizzle / SQLite dialect).
 * ---------------------------------------------------------------------------
 * Mirrors the original Postgres Prisma schema. Postgres enums are modelled as
 * SQLite CHECK constraints; JSON columns use `text` + JSON.stringify/parse
 * (D1 transparently supports JSON via text). Decimals are stored as INTEGER
 * paise (×100) to avoid floating-point drift.
 */
import { sql } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

/* ────────────────── shared enum lists (used in CHECK constraints) ──────── */
export const ROLES = ["CUSTOMER", "PARTNER", "ADMIN"] as const;
export const KYC_STATUSES = ["PENDING", "VERIFIED", "REJECTED"] as const;
export const PARTNER_TIERS = ["BRONZE", "SILVER", "GOLD", "PLATINUM"] as const;
export const PARTNER_ONBOARDING_STEPS = [
  "CONTACT", "MOBILE_VERIFIED", "EMAIL_VERIFIED", "BUSINESS_DETAILS",
  "KYC_DOCS", "BANK_DETAILS", "AGREEMENT", "COMPLETE",
] as const;
export const EMPLOYMENT_TYPES = [
  "SALARIED", "SELF_EMPLOYED", "BUSINESS", "FREELANCER", "UNEMPLOYED", "STUDENT",
] as const;
export const LOAN_TYPES = [
  "PERSONAL_LOAN", "HOME_LOAN", "LOAN_AGAINST_PROPERTY", "BUSINESS_LOAN",
  "CAR_LOAN", "USED_CAR_LOAN", "TWO_WHEELER_LOAN", "EDUCATION_LOAN",
  "GOLD_LOAN", "MICRO_LOAN", "CREDIT_CARD",
] as const;
/** Only Individual Unsecured Loans are offered; other types are retained for historical records. */
export const ACTIVE_LOAN_TYPES = ["PERSONAL_LOAN"] as const;
export const APPLICATION_STATUSES = [
  "LEAD", "LOGIN", "DOC_PENDING", "UNDER_REVIEW",
  "APPROVED", "REJECTED", "DISBURSED", "CANCELLED",
] as const;
export const LEAD_STATUSES = [
  "NEW", "CONTACTED", "QUALIFIED", "APPLICATION_CREATED", "DROPPED", "CONVERTED",
] as const;
export const COMMISSION_STATUSES = ["PENDING", "APPROVED", "PAID", "REVERSED"] as const;
export const DOCUMENT_TAGS = ["KYC", "INCOME", "PROPERTY", "BANK_STATEMENT", "OTHER"] as const;
export const DOCUMENT_STATUSES = ["UPLOADED", "VERIFIED", "REJECTED"] as const;
export const NOTIFICATION_CHANNELS = ["IN_APP", "EMAIL", "SMS"] as const;
export const NOTIFICATION_STATUSES = ["PENDING", "SENT", "FAILED", "READ"] as const;

/* ─────────────────────────── Users & Auth ─────────────────────────────── */
export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull().unique(),
    mobile: text("mobile").unique(),
    passwordHash: text("password_hash"),
    role: text("role", { enum: ROLES }).notNull().default("CUSTOMER"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    lastLoginAt: text("last_login_at"),
    adminRole: text("admin_role"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    deletedAt: text("deleted_at"),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
  },
  (t) => ({
    roleActiveIdx: index("idx_users_role_active").on(t.role, t.isActive),
  }),
);

export const refreshTokens = sqliteTable(
  "refresh_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: text("expires_at").notNull(),
    revokedAt: text("revoked_at"),
    userAgent: text("user_agent"),
    ip: text("ip"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => ({ userIdx: index("idx_refresh_tokens_user").on(t.userId) }),
);

export const otpCodes = sqliteTable(
  "otp_codes",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    channel: text("channel").notNull(),           // "mobile" | "email"
    destination: text("destination").notNull(),
    codeHash: text("code_hash").notNull(),
    purpose: text("purpose").notNull(),           // "login" | "verify" | "reset"
    expiresAt: text("expires_at").notNull(),
    consumedAt: text("consumed_at"),
    attempts: integer("attempts").notNull().default(0),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => ({ destIdx: index("idx_otp_dest_purpose").on(t.destination, t.purpose) }),
);

/* ─────────────────────────── Customer profile ─────────────────────────── */
export const customerProfiles = sqliteTable("customer_profiles", {
  referredPartnerId: text("referred_partner_id"),
  referredAt: text("referred_at"),
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  firstName: text("first_name"),
  lastName: text("last_name"),
  dob: text("dob"),
  gender: text("gender"),
  city: text("city"),
  state: text("state"),
  pincode: text("pincode"),
  panLast4: text("pan_last4"),
  aadhaarLast4: text("aadhaar_last4"),
  employmentType: text("employment_type", { enum: EMPLOYMENT_TYPES }),
  monthlyIncomePaise: integer("monthly_income_paise"),
  employerName: text("employer_name"),
  cibilRange: text("cibil_range"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  deletedAt: text("deleted_at"),
  createdBy: text("created_by"),
  updatedBy: text("updated_by"),
});

export const partnerProfiles = sqliteTable("partner_profiles", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  partnerCode: text("partner_code").notNull().unique(),
  businessName: text("business_name").notNull(),
  businessType: text("business_type"),
  contactPerson: text("contact_person"),
  email: text("email"),
  mobile: text("mobile"),
  city: text("city"),
  state: text("state"),
  pincode: text("pincode"),
  address: text("address"),
  gstNumber: text("gst_number"),
  panNumber: text("pan_number"),
  panLast4: text("pan_last4"),
  aadhaarLast4: text("aadhaar_last4"),
  bankAccount: text("bank_account_json"),
  dob: text("dob"),
  gender: text("gender"),
  tier: text("tier", { enum: PARTNER_TIERS }).notNull().default("BRONZE"),
  onboardingStep: text("onboarding_step", { enum: PARTNER_ONBOARDING_STEPS }).notNull().default("CONTACT"),
  kycStatus: text("kyc_status", { enum: KYC_STATUSES }).notNull().default("PENDING"),
  mobileVerifiedAt: text("mobile_verified_at"),
  emailVerifiedAt: text("email_verified_at"),
  agreementSignedAt: text("agreement_signed_at"),
  activatedAt: text("activated_at"),
  parentPartnerId: text("parent_partner_id"),
  partnerType: text("partner_type").default("INDIVIDUAL"),
  partnerStatus: text("partner_status").notNull().default("APPROVED"),
  onboardingStage: integer("onboarding_stage").notNull().default(7),
  profileJson: text("profile_json").notNull().default("{}"),
  bankStatus: text("bank_status").notNull().default("PENDING"),
  adminRemarks: text("admin_remarks"),
  submittedAt: text("submitted_at"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  deletedAt: text("deleted_at"),
  createdBy: text("created_by"),
  updatedBy: text("updated_by"),
});

/* ─────────────────────────── Lenders & Products ───────────────────────── */
export const lenders = sqliteTable("lenders", {
  id: text("id").primaryKey(),
  name: text("name").notNull().unique(),
  slug: text("slug").notNull().unique(),
  logoUrl: text("logo_url"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  integrationMode: text("integration_mode").notNull().default("mock"),
  webhookUrl: text("webhook_url"),
  lenderType: text("lender_type").default("NBFC"),
  ulEnabled: integer("ul_enabled", { mode: "boolean" }).notNull().default(false),
  ulConfigJson: text("ul_config_json").notNull().default("{}"),
  displayOrder: integer("display_order").notNull().default(0),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  deletedAt: text("deleted_at"),
  createdBy: text("created_by"),
  updatedBy: text("updated_by"),
});

export const loanProducts = sqliteTable(
  "loan_products",
  {
    id: text("id").primaryKey(),
    lenderId: text("lender_id").notNull().references(() => lenders.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    loanType: text("loan_type", { enum: LOAN_TYPES }).notNull(),
    version: integer("version").notNull().default(1),
    minAmountPaise: integer("min_amount_paise").notNull(),
    maxAmountPaise: integer("max_amount_paise").notNull(),
    minTenureMonths: integer("min_tenure_months").notNull(),
    maxTenureMonths: integer("max_tenure_months").notNull(),
    minInterestRateBps: integer("min_interest_rate_bps").notNull(),  // basis points ×100 → 10.50% = 1050
    maxInterestRateBps: integer("max_interest_rate_bps").notNull(),
    processingFeeBps: integer("processing_fee_bps"),
    minMonthlyIncomePaise: integer("min_monthly_income_paise"),
    minCibilScore: integer("min_cibil_score"),
    allowedCitiesJson: text("allowed_cities_json").notNull().default("[]"),   // JSON array
    allowedStatesJson: text("allowed_states_json").notNull().default("[]"),
    commissionBps: integer("commission_bps"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    deletedAt: text("deleted_at"),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
  },
  (t) => ({ typeActiveIdx: index("idx_products_type_active").on(t.loanType, t.active) }),
);

/* ─────────────────────────── Loan Applications ────────────────────────── */
export const loanApplications = sqliteTable(
  "loan_applications",
  {
    id: text("id").primaryKey(),
    referenceNo: text("reference_no").notNull().unique(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    productId: text("product_id").references(() => loanProducts.id, { onDelete: "set null" }),
    lenderId: text("lender_id").references(() => lenders.id, { onDelete: "set null" }),
    loanType: text("loan_type", { enum: LOAN_TYPES }).notNull(),
    amountRequestedPaise: integer("amount_requested_paise").notNull(),
    tenureMonths: integer("tenure_months").notNull(),
    purpose: text("purpose"),
    status: text("status", { enum: APPLICATION_STATUSES }).notNull().default("LEAD"),
    formDataJson: text("form_data_json"),                               // JSON
    rejectionReason: text("rejection_reason"),
    approvedAmountPaise: integer("approved_amount_paise"),
    approvedTenure: integer("approved_tenure"),
    approvedRateBps: integer("approved_rate_bps"),
    disbursedAt: text("disbursed_at"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    deletedAt: text("deleted_at"),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
  },
  (t) => ({
    userStatusIdx: index("idx_apps_user_status").on(t.userId, t.status),
    statusIdx: index("idx_apps_status").on(t.status),
  }),
);

export const applicationStatusHistory = sqliteTable(
  "application_status_history",
  {
    id: text("id").primaryKey(),
    applicationId: text("application_id")
      .notNull()
      .references(() => loanApplications.id, { onDelete: "cascade" }),
    fromStatus: text("from_status", { enum: APPLICATION_STATUSES }),
    toStatus: text("to_status", { enum: APPLICATION_STATUSES }).notNull(),
    note: text("note"),
    changedBy: text("changed_by"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => ({ appIdx: index("idx_ash_app").on(t.applicationId) }),
);

/* ─────────────────────────── Leads (B2B) ──────────────────────────────── */
export const leads = sqliteTable(
  "leads",
  {
    id: text("id").primaryKey(),
    partnerId: text("partner_id").notNull().references(() => partnerProfiles.id, { onDelete: "cascade" }),
    createdById: text("created_by_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    customerName: text("customer_name").notNull(),
    customerMobile: text("customer_mobile").notNull(),
    customerEmail: text("customer_email"),
    loanType: text("loan_type", { enum: LOAN_TYPES }).notNull(),
    amountRequestedPaise: integer("amount_requested_paise"),
    productId: text("product_id").references(() => loanProducts.id, { onDelete: "set null" }),
    city: text("city"),
    status: text("status", { enum: LEAD_STATUSES }).notNull().default("NEW"),
    notes: text("notes"),
    assignedEmployeeId: text("assigned_employee_id"),
    applicationId: text("application_id").unique().references(() => loanApplications.id, { onDelete: "set null" }),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    deletedAt: text("deleted_at"),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
    reportedAt: text("reported_at"),
  },
  (t) => ({ partnerStatusIdx: index("idx_leads_partner_status").on(t.partnerId, t.status) }),
);

export const leadFollowUps = sqliteTable(
  "lead_follow_ups",
  {
    id: text("id").primaryKey(),
    leadId: text("lead_id").notNull().references(() => leads.id, { onDelete: "cascade" }),
    scheduledAt: text("scheduled_at").notNull(),
    note: text("note"),
    doneAt: text("done_at"),
    createdBy: text("created_by"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => ({ leadIdx: index("idx_lfu_lead").on(t.leadId) }),
);

/* ─────────────────────────── Commissions ──────────────────────────────── */
export const commissions = sqliteTable(
  "commissions",
  {
    id: text("id").primaryKey(),
    partnerId: text("partner_id").notNull().references(() => partnerProfiles.id, { onDelete: "cascade" }),
    leadId: text("lead_id").references(() => leads.id, { onDelete: "set null" }),
    productId: text("product_id").references(() => loanProducts.id, { onDelete: "set null" }),
    amountPaise: integer("amount_paise").notNull(),
    payoutBps: integer("payout_bps"),
    status: text("status", { enum: COMMISSION_STATUSES }).notNull().default("PENDING"),
    paidAt: text("paid_at"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => ({ partnerStatusIdx: index("idx_commissions_partner_status").on(t.partnerId, t.status) }),
);

/* ─────────────────────────── Documents ────────────────────────────────── */
export const documents = sqliteTable(
  "documents",
  {
    id: text("id").primaryKey(),
    ownerUserId: text("owner_user_id").notNull(),
    applicationId: text("application_id").references(() => loanApplications.id, { onDelete: "cascade" }),
    tag: text("tag", { enum: DOCUMENT_TAGS }).notNull().default("OTHER"),
    fileName: text("file_name").notNull(),
    documentName: text("document_name"),
    mimeType: text("mime_type"),
    sizeBytes: integer("size_bytes"),
    storageKey: text("storage_key").notNull(),
    version: integer("version").notNull().default(1),
    status: text("status", { enum: DOCUMENT_STATUSES }).notNull().default("UPLOADED"),
    rejectionReason: text("rejection_reason"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    deletedAt: text("deleted_at"),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
  },
  (t) => ({
    ownerIdx: index("idx_docs_owner").on(t.ownerUserId),
    appIdx: index("idx_docs_app").on(t.applicationId),
  }),
);

/* ─────────────────────────── Notifications ────────────────────────────── */
export const notificationTemplates = sqliteTable("notification_templates", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  channel: text("channel", { enum: NOTIFICATION_CHANNELS }).notNull(),
  subject: text("subject"),
  body: text("body").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const notifications = sqliteTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    channel: text("channel", { enum: NOTIFICATION_CHANNELS }).notNull(),
    templateCode: text("template_code"),
    title: text("title").notNull(),
    body: text("body").notNull(),
    status: text("status", { enum: NOTIFICATION_STATUSES }).notNull().default("PENDING"),
    readAt: text("read_at"),
    metadataJson: text("metadata_json"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => ({ userStatusIdx: index("idx_notifs_user_status").on(t.userId, t.status) }),
);

/* ─────────────────────────── Audit log ────────────────────────────────── */
export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    metadataJson: text("metadata_json"),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => ({
    entityIdx: index("idx_audit_entity").on(t.entityType, t.entityId),
    actorIdx: index("idx_audit_actor").on(t.actorId),
  }),
);

/* ─────────────────────────── Quotes (shareable) ───────────────────────── */
export const quotes = sqliteTable(
  "quotes",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    loanType: text("loan_type", { enum: LOAN_TYPES }).notNull(),
    amountPaise: integer("amount_paise").notNull(),
    tenureMonths: integer("tenure_months").notNull(),
    monthlyIncomePaise: integer("monthly_income_paise"),
    cibilScore: integer("cibil_score"),
    city: text("city"),
    state: text("state"),
    offersJson: text("offers_json").notNull().default("[]"),
    shareSlug: text("share_slug").unique(),
    shareExpiresAt: text("share_expires_at"),
    fullName: text("full_name"),
    mobile: text("mobile"),
    email: text("email"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => ({ slugIdx: uniqueIndex("idx_quotes_slug").on(t.shareSlug) }),
);

/* ─────────────────────────── UI Config ────────────────────────────────── */
export const uiConfigs = sqliteTable(
  "ui_configs",
  {
    config: text("config").primaryKey(), // Using 'config' column to store the key/name as requested
    value: integer("value", { mode: "boolean" }).notNull(),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  }
);

/* ─────────────────────────── System State ─────────────────────────────── */
export const systemStates = sqliteTable(
  "system_states",
  {
    key: text("key").primaryKey(),
    value: text("value").notNull(),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  }
);

/* ─────────────────────────── Commission Rules ─────────────────────────── */
export const commissionRules = sqliteTable(
  "commission_rules",
  {
    id: text("id").primaryKey(),
    loanType: text("loan_type", { enum: LOAN_TYPES }).notNull().unique(),
    ruleType: text("rule_type").notNull().default("PERCENT"), // "PERCENT" | "FLAT"
    payoutBps: integer("payout_bps"), // e.g. 150 bps = 1.5% (percentage * 100)
    flatAmountPaise: integer("flat_amount_paise"),
    minAmountPaise: integer("min_amount_paise"),
    maxAmountPaise: integer("max_amount_paise"),
    notes: text("notes"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  }
);

/* ─────────────────────────── SMS Logs ────────────────────────────────── */
export const smsLogs = sqliteTable(
  "sms_logs",
  {
    id: text("id").primaryKey(),
    phone: text("phone").notNull(),
    country: text("country").notNull(),
    provider: text("provider").notNull(),
    status: text("status").notNull(), // "SUCCESS" | "FAILED"
    purpose: text("purpose").notNull(),
    messageId: text("message_id"),
    error: text("error"),
    responseTime: integer("response_time"), // in milliseconds
    cost: integer("cost"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => ({
    phoneIdx: index("idx_sms_logs_phone").on(t.phone),
    createdIdx: index("idx_sms_logs_created").on(t.createdAt),
  })
);

/* ─────────────────────────── User Feedback ───────────────────────────── */
export const userFeedback = sqliteTable(
  "user_feedback",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    ratingLabel: text("rating_label").notNull(),
    ipAddress: text("ip_address"),
    device: text("device"),
    platform: text("platform"),
    appVersion: text("app_version"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => ({
    userIdx: index("idx_user_feedback_user").on(t.userId),
    ratingIdx: index("idx_user_feedback_rating").on(t.rating),
  })
);

export const creditScoreRequests = sqliteTable(
  "credit_score_requests",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    fullName: text("full_name").notNull(),
    mobile: text("mobile").notNull(),
    email: text("email"),
    score: integer("score").notNull(),
    status: text("status").notNull().default("COMPLETED"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => ({
    userIdx: index("idx_credit_score_requests_user").on(t.userId),
    mobileIdx: index("idx_credit_score_requests_mobile").on(t.mobile),
  })
);


/* ─────────────────── Individual Unsecured Loans marketplace ───────────────── */
export const UL_STATUSES = [
  "APPLICATION_STARTED", "DETAILS_SUBMITTED", "BUREAU_CHECK_PENDING", "BUREAU_CHECK_COMPLETED",
  "ELIGIBILITY_COMPLETED", "LENDER_SELECTED", "LEAD_SUBMITTED", "APPLICATION_IN_PROGRESS",
  "DOCUMENTS_PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "DISBURSED", "CUSTOMER_WITHDRAWN",
] as const;
export const ADMIN_ROLES = [
  "SUPER_ADMIN", "OPERATIONS", "SALES_RM", "LENDER_MANAGEMENT", "MIS_REPORTING", "CUSTOMER_SUPPORT", "EMPLOYEE",
] as const;
export const PARTNER_TYPES = ["INDIVIDUAL", "SOLE_PROPRIETORSHIP", "PARTNERSHIP", "PRIVATE_LIMITED"] as const;
export const PARTNER_STATUSES = [
  "DRAFT", "SUBMITTED", "UNDER_REVIEW", "DOCUMENTS_PENDING", "RESUBMISSION_REQUIRED", "AGREEMENT_PENDING",
  "BANK_VERIFICATION_PENDING", "APPROVED", "REJECTED", "SUSPENDED", "DEACTIVATED",
] as const;

const ts = () => text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`);

export const loanPurposes = sqliteTable("loan_purposes", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  icon: text("icon"),
  displayOrder: integer("display_order").notNull().default(0),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  showOnHomepage: integer("show_on_homepage", { mode: "boolean" }).notNull().default(true),
  createdAt: ts(),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const ulApplications = sqliteTable("ul_applications", {
  id: text("id").primaryKey(),
  applicationNo: text("application_no").notNull().unique(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  mobile: text("mobile").notNull(),
  purposeId: text("purpose_id"),
  purposeOther: text("purpose_other"),
  amountPaise: integer("amount_paise"),
  tenureMonths: integer("tenure_months"),
  existingEmiPaise: integer("existing_emi_paise").default(0),
  preferredEmiPaise: integer("preferred_emi_paise"),
  employmentCategory: text("employment_category"),
  monthlyIncomePaise: integer("monthly_income_paise"),
  fullName: text("full_name"),
  dob: text("dob"),
  gender: text("gender"),
  email: text("email"),
  panEncrypted: text("pan_encrypted"),
  panHash: text("pan_hash"),
  panLast4: text("pan_last4"),
  pincode: text("pincode"),
  city: text("city"),
  state: text("state"),
  status: text("status", { enum: UL_STATUSES }).notNull().default("APPLICATION_STARTED"),
  currentStep: integer("current_step").notNull().default(1),
  bureauReportId: text("bureau_report_id"),
  selectedOfferId: text("selected_offer_id"),
  lenderId: text("lender_id"),
  lenderReference: text("lender_reference"),
  partnerId: text("partner_id"),
  attributionSource: text("attribution_source").notNull().default("DIRECT"),
  leadId: text("lead_id"),
  isTopup: integer("is_topup", { mode: "boolean" }).notNull().default(false),
  reviewFlagsJson: text("review_flags_json").notNull().default("[]"),
  sanctionedAmountPaise: integer("sanctioned_amount_paise"),
  disbursedAmountPaise: integer("disbursed_amount_paise"),
  disbursedAt: text("disbursed_at"),
  emiAmountPaise: integer("emi_amount_paise"),
  emiDay: integer("emi_day"),
  lenderRateBps: integer("lender_rate_bps"),
  assignedTo: text("assigned_to"),
  statusUpdatedAt: text("status_updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  createdAt: ts(),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const ulBureauReports = sqliteTable("ul_bureau_reports", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  applicationId: text("application_id").notNull(),
  panHash: text("pan_hash"),
  bureau: text("bureau").notNull().default("CIBIL"),
  consentStatus: text("consent_status").notNull().default("GRANTED"),
  consentTextVersion: text("consent_text_version").notNull(),
  consentAt: text("consent_at").notNull(),
  consentIp: text("consent_ip"),
  bureauReference: text("bureau_reference"),
  status: text("status").notNull().default("COMPLETED"),
  score: integer("score"),
  reportJson: text("report_json").notNull().default("{}"),
  isSimulated: integer("is_simulated", { mode: "boolean" }).notNull().default(true),
  validUntil: text("valid_until").notNull(),
  createdAt: ts(),
});

export const ulOffers = sqliteTable("ul_offers", {
  id: text("id").primaryKey(),
  applicationId: text("application_id").notNull(),
  lenderId: text("lender_id").notNull(),
  eligibility: text("eligibility").notNull(),
  reasonsJson: text("reasons_json").notNull().default("[]"),
  amountPaise: integer("amount_paise"),
  rateMinBps: integer("rate_min_bps"),
  rateMaxBps: integer("rate_max_bps"),
  tenureMonths: integer("tenure_months"),
  emiPaise: integer("emi_paise"),
  feesText: text("fees_text"),
  selected: integer("selected", { mode: "boolean" }).notNull().default(false),
  createdAt: ts(),
});

export const ulStatusHistory = sqliteTable("ul_status_history", {
  id: text("id").primaryKey(),
  applicationId: text("application_id").notNull(),
  fromStatus: text("from_status"),
  toStatus: text("to_status").notNull(),
  note: text("note"),
  changedBy: text("changed_by"),
  createdAt: ts(),
});

export const ulHandoffs = sqliteTable("ul_handoffs", {
  id: text("id").primaryKey(),
  applicationId: text("application_id").notNull(),
  lenderId: text("lender_id").notNull(),
  mode: text("mode").notNull(),
  idempotencyKey: text("idempotency_key").notNull().unique(),
  status: text("status").notNull().default("INITIATED"),
  lenderReference: text("lender_reference"),
  redirectUrl: text("redirect_url"),
  requestSummaryJson: text("request_summary_json").notNull().default("{}"),
  responseSummaryJson: text("response_summary_json").notNull().default("{}"),
  attempts: integer("attempts").notNull().default(1),
  createdAt: ts(),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const partnerDocRequirements = sqliteTable("partner_doc_requirements", {
  id: text("id").primaryKey(),
  partnerType: text("partner_type").notNull(),
  docKey: text("doc_key").notNull(),
  label: text("label").notNull(),
  mandatory: integer("mandatory", { mode: "boolean" }).notNull().default(true),
  displayOrder: integer("display_order").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
});

export const agreementTemplates = sqliteTable("agreement_templates", {
  id: text("id").primaryKey(),
  agreementType: text("agreement_type").notNull(),
  partnerType: text("partner_type").notNull().default("ALL"),
  version: integer("version").notNull().default(1),
  title: text("title").notNull(),
  body: text("body").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: ts(),
});

export const partnerAgreements = sqliteTable("partner_agreements", {
  id: text("id").primaryKey(),
  partnerId: text("partner_id").notNull(),
  templateId: text("template_id").notNull(),
  agreementType: text("agreement_type").notNull(),
  version: integer("version").notNull(),
  signatoryName: text("signatory_name").notNull(),
  signatoryDesignation: text("signatory_designation"),
  acceptedAt: text("accepted_at").notNull(),
  ip: text("ip"),
  userAgent: text("user_agent"),
  contentHash: text("content_hash").notNull(),
  esignStatus: text("esign_status").notNull().default("ACCEPTED"),
  createdAt: ts(),
});

export const commissionRateCards = sqliteTable("commission_rate_cards", {
  id: text("id").primaryKey(),
  version: integer("version").notNull().default(1),
  purposeId: text("purpose_id"),
  lenderId: text("lender_id"),
  outcome: text("outcome").notNull().default("DISBURSED"),
  ruleType: text("rule_type").notNull().default("PERCENT"),
  payoutBps: integer("payout_bps"),
  flatAmountPaise: integer("flat_amount_paise"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  notes: text("notes"),
  createdBy: text("created_by"),
  createdAt: ts(),
});

export const partnerCommissionLedger = sqliteTable("partner_commission_ledger", {
  id: text("id").primaryKey(),
  partnerId: text("partner_id").notNull(),
  applicationId: text("application_id").notNull().unique(),
  rateCardId: text("rate_card_id"),
  rateCardVersion: integer("rate_card_version"),
  baseAmountPaise: integer("base_amount_paise").notNull(),
  commissionPaise: integer("commission_paise").notNull(),
  status: text("status").notNull().default("PENDING"),
  payoutRunId: text("payout_run_id"),
  notes: text("notes"),
  createdAt: ts(),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const partnerPayoutRuns = sqliteTable("partner_payout_runs", {
  id: text("id").primaryKey(),
  runNo: text("run_no").notNull().unique(),
  status: text("status").notNull().default("DRAFT"),
  totalPaise: integer("total_paise").notNull().default(0),
  entryCount: integer("entry_count").notNull().default(0),
  paymentReference: text("payment_reference"),
  createdBy: text("created_by"),
  approvedBy: text("approved_by"),
  approvedAt: text("approved_at"),
  paidAt: text("paid_at"),
  createdAt: ts(),
});

export const partnerChangeRequests = sqliteTable("partner_change_requests", {
  id: text("id").primaryKey(),
  partnerId: text("partner_id").notNull(),
  changesJson: text("changes_json").notNull(),
  status: text("status").notNull().default("PENDING"),
  reviewedBy: text("reviewed_by"),
  remarks: text("remarks"),
  createdAt: ts(),
});

/* ─────────── Ops workflow, settings, referral history (0012) ─────────── */
export const siteSettings = sqliteTable("site_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedBy: text("updated_by"),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});
export const ulTasks = sqliteTable("ul_tasks", {
  id: text("id").primaryKey(),
  applicationId: text("application_id"),
  leadId: text("lead_id"),
  assignedTo: text("assigned_to").notNull(),
  title: text("title").notNull(),
  dueAt: text("due_at"),
  status: text("status").notNull().default("OPEN"),
  createdBy: text("created_by"),
  completedAt: text("completed_at"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});
export const ulRemarks = sqliteTable("ul_remarks", {
  id: text("id").primaryKey(),
  applicationId: text("application_id").notNull(),
  authorId: text("author_id").notNull(),
  body: text("body").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});
export const referralEvents = sqliteTable("referral_events", {
  id: text("id").primaryKey(),
  partnerId: text("partner_id").notNull(),
  event: text("event").notNull(),
  userId: text("user_id"),
  applicationId: text("application_id"),
  visitorId: text("visitor_id"),
  metaJson: text("meta_json"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

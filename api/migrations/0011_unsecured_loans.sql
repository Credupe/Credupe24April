-- Individual Unsecured Loans marketplace: unified journey, bureau, matching, handoff, partner programme.

CREATE TABLE `loan_purposes` (
  `id` text PRIMARY KEY NOT NULL,
  `slug` text NOT NULL UNIQUE,
  `title` text NOT NULL,
  `description` text,
  `icon` text,
  `display_order` integer DEFAULT 0 NOT NULL,
  `is_active` integer DEFAULT 1 NOT NULL,
  `show_on_homepage` integer DEFAULT 1 NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
  `updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);

INSERT INTO `loan_purposes` (`id`,`slug`,`title`,`description`,`icon`,`display_order`) VALUES
 ('pur_marriage','marriage','Marriage','Fund the wedding, venue, jewellery and celebrations.','Heart',1),
 ('pur_home_reno','home-renovation','Home Renovation','Repairs, interiors, furniture and upgrades for your home.','Hammer',2),
 ('pur_education','education','Education','Courses, certifications, fees and learning needs.','GraduationCap',3),
 ('pur_travel','travel','Travel','Domestic or international holidays and trips.','Plane',4),
 ('pur_medical','medical','Medical','Hospital bills, treatments and medical emergencies.','Stethoscope',5),
 ('pur_shopping','shopping','Shopping','Electronics, appliances and big-ticket purchases.','ShoppingBag',6),
 ('pur_lifestyle','lifestyle','Lifestyle','Hobbies, gadgets and lifestyle upgrades.','Sparkles',7),
 ('pur_business_personal','business-personal-needs','Business Personal Needs','Personal funds to support your work or venture.','Briefcase',8),
 ('pur_debt_consolidation','debt-consolidation','Debt Consolidation','Combine existing high-cost debts into one EMI.','Layers',9),
 ('pur_other','other','Other Personal Needs','Any other legitimate personal requirement.','CircleEllipsis',10);

ALTER TABLE `lenders` ADD COLUMN `lender_type` text DEFAULT 'NBFC';
ALTER TABLE `lenders` ADD COLUMN `ul_enabled` integer DEFAULT 0 NOT NULL;
ALTER TABLE `lenders` ADD COLUMN `ul_config_json` text DEFAULT '{}' NOT NULL;
ALTER TABLE `lenders` ADD COLUMN `display_order` integer DEFAULT 0 NOT NULL;

CREATE TABLE `ul_applications` (
  `id` text PRIMARY KEY NOT NULL,
  `application_no` text NOT NULL UNIQUE,
  `user_id` text NOT NULL REFERENCES `users`(`id`) ON DELETE CASCADE,
  `mobile` text NOT NULL,
  `purpose_id` text REFERENCES `loan_purposes`(`id`) ON DELETE SET NULL,
  `purpose_other` text,
  `amount_paise` integer,
  `tenure_months` integer,
  `existing_emi_paise` integer DEFAULT 0,
  `preferred_emi_paise` integer,
  `employment_category` text,
  `monthly_income_paise` integer,
  `full_name` text,
  `dob` text,
  `gender` text,
  `email` text,
  `pan_encrypted` text,
  `pan_hash` text,
  `pan_last4` text,
  `pincode` text,
  `city` text,
  `state` text,
  `status` text DEFAULT 'APPLICATION_STARTED' NOT NULL,
  `current_step` integer DEFAULT 1 NOT NULL,
  `bureau_report_id` text,
  `selected_offer_id` text,
  `lender_id` text REFERENCES `lenders`(`id`) ON DELETE SET NULL,
  `lender_reference` text,
  `partner_id` text REFERENCES `partner_profiles`(`id`) ON DELETE SET NULL,
  `attribution_source` text DEFAULT 'DIRECT' NOT NULL,
  `lead_id` text,
  `is_topup` integer DEFAULT 0 NOT NULL,
  `review_flags_json` text DEFAULT '[]' NOT NULL,
  `sanctioned_amount_paise` integer,
  `disbursed_amount_paise` integer,
  `disbursed_at` text,
  `emi_amount_paise` integer,
  `emi_day` integer,
  `lender_rate_bps` integer,
  `status_updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
  `updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX `idx_ul_apps_user` ON `ul_applications` (`user_id`);
CREATE INDEX `idx_ul_apps_status` ON `ul_applications` (`status`);
CREATE INDEX `idx_ul_apps_partner` ON `ul_applications` (`partner_id`);
CREATE INDEX `idx_ul_apps_pan` ON `ul_applications` (`pan_hash`);
CREATE INDEX `idx_ul_apps_mobile` ON `ul_applications` (`mobile`);

CREATE TABLE `ul_bureau_reports` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` text NOT NULL REFERENCES `users`(`id`) ON DELETE CASCADE,
  `application_id` text NOT NULL,
  `pan_hash` text,
  `bureau` text DEFAULT 'CIBIL' NOT NULL,
  `consent_status` text DEFAULT 'GRANTED' NOT NULL,
  `consent_text_version` text NOT NULL,
  `consent_at` text NOT NULL,
  `consent_ip` text,
  `bureau_reference` text,
  `status` text DEFAULT 'COMPLETED' NOT NULL,
  `score` integer,
  `report_json` text DEFAULT '{}' NOT NULL,
  `is_simulated` integer DEFAULT 1 NOT NULL,
  `valid_until` text NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX `idx_ul_bureau_user` ON `ul_bureau_reports` (`user_id`);

CREATE TABLE `ul_offers` (
  `id` text PRIMARY KEY NOT NULL,
  `application_id` text NOT NULL REFERENCES `ul_applications`(`id`) ON DELETE CASCADE,
  `lender_id` text NOT NULL REFERENCES `lenders`(`id`) ON DELETE CASCADE,
  `eligibility` text NOT NULL,
  `reasons_json` text DEFAULT '[]' NOT NULL,
  `amount_paise` integer,
  `rate_min_bps` integer,
  `rate_max_bps` integer,
  `tenure_months` integer,
  `emi_paise` integer,
  `fees_text` text,
  `selected` integer DEFAULT 0 NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX `idx_ul_offers_app` ON `ul_offers` (`application_id`);

CREATE TABLE `ul_status_history` (
  `id` text PRIMARY KEY NOT NULL,
  `application_id` text NOT NULL REFERENCES `ul_applications`(`id`) ON DELETE CASCADE,
  `from_status` text,
  `to_status` text NOT NULL,
  `note` text,
  `changed_by` text,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX `idx_ul_hist_app` ON `ul_status_history` (`application_id`);

CREATE TABLE `ul_handoffs` (
  `id` text PRIMARY KEY NOT NULL,
  `application_id` text NOT NULL REFERENCES `ul_applications`(`id`) ON DELETE CASCADE,
  `lender_id` text NOT NULL REFERENCES `lenders`(`id`) ON DELETE CASCADE,
  `mode` text NOT NULL,
  `idempotency_key` text NOT NULL UNIQUE,
  `status` text DEFAULT 'INITIATED' NOT NULL,
  `lender_reference` text,
  `redirect_url` text,
  `request_summary_json` text DEFAULT '{}' NOT NULL,
  `response_summary_json` text DEFAULT '{}' NOT NULL,
  `attempts` integer DEFAULT 1 NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
  `updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);

ALTER TABLE `users` ADD COLUMN `admin_role` text;

ALTER TABLE `partner_profiles` ADD COLUMN `partner_type` text DEFAULT 'INDIVIDUAL';
ALTER TABLE `partner_profiles` ADD COLUMN `partner_status` text DEFAULT 'APPROVED' NOT NULL;
ALTER TABLE `partner_profiles` ADD COLUMN `onboarding_stage` integer DEFAULT 7 NOT NULL;
ALTER TABLE `partner_profiles` ADD COLUMN `profile_json` text DEFAULT '{}' NOT NULL;
ALTER TABLE `partner_profiles` ADD COLUMN `bank_status` text DEFAULT 'PENDING' NOT NULL;
ALTER TABLE `partner_profiles` ADD COLUMN `admin_remarks` text;
ALTER TABLE `partner_profiles` ADD COLUMN `submitted_at` text;

CREATE TABLE `partner_doc_requirements` (
  `id` text PRIMARY KEY NOT NULL,
  `partner_type` text NOT NULL,
  `doc_key` text NOT NULL,
  `label` text NOT NULL,
  `mandatory` integer DEFAULT 1 NOT NULL,
  `display_order` integer DEFAULT 0 NOT NULL,
  `active` integer DEFAULT 1 NOT NULL
);
CREATE UNIQUE INDEX `idx_pdr_type_key` ON `partner_doc_requirements` (`partner_type`,`doc_key`);

INSERT INTO `partner_doc_requirements` (`id`,`partner_type`,`doc_key`,`label`,`mandatory`,`display_order`) VALUES
 ('pdr_i1','INDIVIDUAL','PAN','PAN Card',1,1),
 ('pdr_i2','INDIVIDUAL','ID_PROOF','Aadhaar / ID Proof',1,2),
 ('pdr_i3','INDIVIDUAL','PHOTO','Photograph',1,3),
 ('pdr_i4','INDIVIDUAL','ADDRESS_PROOF','Address Proof',1,4),
 ('pdr_s1','SOLE_PROPRIETORSHIP','PROPRIETOR_PAN','Proprietor''s PAN',1,1),
 ('pdr_s2','SOLE_PROPRIETORSHIP','ID_ADDRESS_PROOF','ID / Address Proof',1,2),
 ('pdr_s3','SOLE_PROPRIETORSHIP','BUSINESS_PAN','Business PAN',0,3),
 ('pdr_s4','SOLE_PROPRIETORSHIP','GST_CERT','GST Certificate',0,4),
 ('pdr_s5','SOLE_PROPRIETORSHIP','UDYAM_CERT','Udyam Certificate',0,5),
 ('pdr_s6','SOLE_PROPRIETORSHIP','BUSINESS_PROOF','Business Proof / Shop Establishment',1,6),
 ('pdr_s7','SOLE_PROPRIETORSHIP','CHEQUE','Cancelled Cheque / Bank Statement',1,7),
 ('pdr_p1','PARTNERSHIP','FIRM_PAN','Firm PAN',1,1),
 ('pdr_p2','PARTNERSHIP','PARTNERSHIP_DEED','Partnership Deed',1,2),
 ('pdr_p3','PARTNERSHIP','REGISTRATION_CERT','Registration Certificate',0,3),
 ('pdr_p4','PARTNERSHIP','GST_CERT','GST Certificate',0,4),
 ('pdr_p5','PARTNERSHIP','ADDRESS_PROOF','Address Proof',1,5),
 ('pdr_p6','PARTNERSHIP','PARTNERS_KYC','Partners'' PAN / KYC',1,6),
 ('pdr_p7','PARTNERSHIP','AUTH_LETTER','Authorization Letter / Resolution',1,7),
 ('pdr_p8','PARTNERSHIP','CHEQUE','Cancelled Cheque / Bank Statement',1,8),
 ('pdr_c1','PRIVATE_LIMITED','COI','Certificate of Incorporation',1,1),
 ('pdr_c2','PRIVATE_LIMITED','COMPANY_PAN','Company PAN',1,2),
 ('pdr_c3','PRIVATE_LIMITED','MOA','MOA',1,3),
 ('pdr_c4','PRIVATE_LIMITED','AOA','AOA',1,4),
 ('pdr_c5','PRIVATE_LIMITED','GST_CERT','GST Certificate',0,5),
 ('pdr_c6','PRIVATE_LIMITED','ADDRESS_PROOF','Address Proof',1,6),
 ('pdr_c7','PRIVATE_LIMITED','DIRECTORS_LIST','Directors List',1,7),
 ('pdr_c8','PRIVATE_LIMITED','DIRECTORS_KYC','Directors'' PAN / KYC',1,8),
 ('pdr_c9','PRIVATE_LIMITED','BOARD_RESOLUTION','Board Resolution',1,9),
 ('pdr_c10','PRIVATE_LIMITED','SHAREHOLDING','Shareholding / Beneficial Ownership',1,10),
 ('pdr_c11','PRIVATE_LIMITED','CHEQUE','Cancelled Cheque / Bank Statement',1,11);

CREATE TABLE `agreement_templates` (
  `id` text PRIMARY KEY NOT NULL,
  `agreement_type` text NOT NULL,
  `partner_type` text DEFAULT 'ALL' NOT NULL,
  `version` integer DEFAULT 1 NOT NULL,
  `title` text NOT NULL,
  `body` text NOT NULL,
  `active` integer DEFAULT 1 NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);

INSERT INTO `agreement_templates` (`id`,`agreement_type`,`partner_type`,`version`,`title`,`body`) VALUES
 ('agt_nda_v1','NDA','ALL',1,'Partner Non-Disclosure Agreement','This Non-Disclosure Agreement is entered into between Credupe Techfin Private Limited ("Credupe") and the Partner named in this onboarding application.

1. Confidential Information includes customer data, lender commercials, pricing, technology and business plans shared by Credupe.
2. The Partner shall use Confidential Information only to refer customers to Credupe and shall not disclose it to any third party.
3. Customer data may be collected and shared only with the customer''s explicit consent and only through the Credupe platform.
4. Obligations survive termination for a period of three (3) years.
5. This Agreement is governed by the laws of India.'),
 ('agt_ref_v1','REFERRAL','ALL',1,'Partner Referral Agreement','This Referral Agreement is entered into between Credupe Techfin Private Limited ("Credupe"), a Lending Service Provider, and the Partner.

1. The Partner may refer prospective borrowers to Credupe using the unique Partner ID and referral link issued to it.
2. Credupe is not a lender. Credit decisions, pricing and disbursement are made solely by the lending partners.
3. The Partner shall not promise loan approval, collect any fee or money from customers, or misrepresent any lender.
4. Commission is earned only on successful disbursement as per the rate card in force and is subject to reversal on cancellation or early foreclosure clawbacks.
5. Credupe may suspend or deactivate the Partner for breach of this Agreement or applicable RBI guidelines.');

CREATE TABLE `partner_agreements` (
  `id` text PRIMARY KEY NOT NULL,
  `partner_id` text NOT NULL REFERENCES `partner_profiles`(`id`) ON DELETE CASCADE,
  `template_id` text NOT NULL,
  `agreement_type` text NOT NULL,
  `version` integer NOT NULL,
  `signatory_name` text NOT NULL,
  `signatory_designation` text,
  `accepted_at` text NOT NULL,
  `ip` text,
  `user_agent` text,
  `content_hash` text NOT NULL,
  `esign_status` text DEFAULT 'ACCEPTED' NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX `idx_pa_partner` ON `partner_agreements` (`partner_id`);

CREATE TABLE `commission_rate_cards` (
  `id` text PRIMARY KEY NOT NULL,
  `version` integer DEFAULT 1 NOT NULL,
  `purpose_id` text,
  `lender_id` text,
  `outcome` text DEFAULT 'DISBURSED' NOT NULL,
  `rule_type` text DEFAULT 'PERCENT' NOT NULL,
  `payout_bps` integer,
  `flat_amount_paise` integer,
  `active` integer DEFAULT 1 NOT NULL,
  `notes` text,
  `created_by` text,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);

INSERT INTO `commission_rate_cards` (`id`,`version`,`outcome`,`rule_type`,`payout_bps`,`notes`) VALUES
 ('crc_default_v1',1,'DISBURSED','PERCENT',100,'Default 1% of disbursed amount');

CREATE TABLE `partner_commission_ledger` (
  `id` text PRIMARY KEY NOT NULL,
  `partner_id` text NOT NULL REFERENCES `partner_profiles`(`id`) ON DELETE CASCADE,
  `application_id` text NOT NULL UNIQUE,
  `rate_card_id` text,
  `rate_card_version` integer,
  `base_amount_paise` integer NOT NULL,
  `commission_paise` integer NOT NULL,
  `status` text DEFAULT 'PENDING' NOT NULL,
  `payout_run_id` text,
  `notes` text,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
  `updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX `idx_pcl_partner` ON `partner_commission_ledger` (`partner_id`,`status`);

CREATE TABLE `partner_payout_runs` (
  `id` text PRIMARY KEY NOT NULL,
  `run_no` text NOT NULL UNIQUE,
  `status` text DEFAULT 'DRAFT' NOT NULL,
  `total_paise` integer DEFAULT 0 NOT NULL,
  `entry_count` integer DEFAULT 0 NOT NULL,
  `payment_reference` text,
  `created_by` text,
  `approved_by` text,
  `approved_at` text,
  `paid_at` text,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE `partner_change_requests` (
  `id` text PRIMARY KEY NOT NULL,
  `partner_id` text NOT NULL REFERENCES `partner_profiles`(`id`) ON DELETE CASCADE,
  `changes_json` text NOT NULL,
  `status` text DEFAULT 'PENDING' NOT NULL,
  `reviewed_by` text,
  `remarks` text,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);

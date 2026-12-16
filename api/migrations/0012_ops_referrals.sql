-- Ops/employee workflow, configurable settings, referral attribution history.
CREATE TABLE `site_settings` (
  `key` text PRIMARY KEY NOT NULL,
  `value` text NOT NULL,
  `updated_by` text,
  `updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
INSERT INTO `site_settings` (`key`,`value`) VALUES
 ('promo_banner','{"enabled":true,"title":"Get a Personal Loan at Interest Rates Starting from 10% p.a.","ratePct":10,"benefits":["Quick processing","Minimal documentation","Flexible repayment options"],"disclaimer":"Rates subject to lender terms and eligibility."}');

ALTER TABLE `ul_applications` ADD COLUMN `assigned_to` text;
CREATE INDEX `idx_ul_apps_assigned` ON `ul_applications` (`assigned_to`);
ALTER TABLE `leads` ADD COLUMN `assigned_employee_id` text;

CREATE TABLE `ul_tasks` (
  `id` text PRIMARY KEY NOT NULL,
  `application_id` text,
  `lead_id` text,
  `assigned_to` text NOT NULL,
  `title` text NOT NULL,
  `due_at` text,
  `status` text DEFAULT 'OPEN' NOT NULL,
  `created_by` text,
  `completed_at` text,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX `idx_ul_tasks_assignee` ON `ul_tasks` (`assigned_to`,`status`);

CREATE TABLE `ul_remarks` (
  `id` text PRIMARY KEY NOT NULL,
  `application_id` text NOT NULL,
  `author_id` text NOT NULL,
  `body` text NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX `idx_ul_remarks_app` ON `ul_remarks` (`application_id`);

ALTER TABLE `customer_profiles` ADD COLUMN `referred_partner_id` text;
ALTER TABLE `customer_profiles` ADD COLUMN `referred_at` text;

CREATE TABLE `referral_events` (
  `id` text PRIMARY KEY NOT NULL,
  `partner_id` text NOT NULL,
  `event` text NOT NULL,
  `user_id` text,
  `application_id` text,
  `visitor_id` text,
  `meta_json` text,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX `idx_ref_events_partner` ON `referral_events` (`partner_id`,`event`);

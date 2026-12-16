-- LOCAL / STAGING ONLY. Sample admin + demo lenders for testing the Individual Unsecured Loans journey.
-- Demo lenders use illustrative terms only; replace with real lender-approved terms before go-live.

INSERT OR IGNORE INTO `users` (`id`,`email`,`password_hash`,`role`,`admin_role`,`is_active`) VALUES
 ('u_seed_admin','admin@credupe.local','$2a$10$89KQPqHVFqF0q8shmfNwpuKexUhl3dd3ZPGyjN.m39X80HQpZOavq','ADMIN','SUPER_ADMIN',1),
 ('u_seed_ops','ops@credupe.local','$2a$10$89KQPqHVFqF0q8shmfNwpuKexUhl3dd3ZPGyjN.m39X80HQpZOavq','ADMIN','OPERATIONS',1);

INSERT OR IGNORE INTO `lenders` (`id`,`name`,`slug`,`active`,`integration_mode`,`lender_type`,`ul_enabled`,`display_order`,`ul_config_json`) VALUES
 ('lnd_demo_api','Demo Bank (API)','demo-bank-api',1,'API','BANK',1,1,
  '{"minAmountInr":50000,"maxAmountInr":1500000,"minRatePct":10.5,"maxRatePct":16,"minTenureMonths":12,"maxTenureMonths":60,"minCibilScore":700,"minMonthlyIncomeInr":25000,"minAge":21,"maxAge":60,"employmentTypes":["SALARIED"],"maxFoirPct":55,"processingFee":"Up to 2% + GST","prepaymentCharges":"Nil after 12 EMIs","terms":"Indicative only. Final terms by lender.","realtimeOffers":true,"bureauValidityDays":30,"webhookSecret":"demo-webhook-secret","slaHours":{"LEAD_SUBMITTED":24,"UNDER_REVIEW":72}}'),
 ('lnd_demo_redirect','Demo NBFC (Redirect)','demo-nbfc-redirect',1,'REDIRECT','NBFC',1,2,
  '{"minAmountInr":50000,"maxAmountInr":1000000,"minRatePct":13,"maxRatePct":24,"minTenureMonths":6,"maxTenureMonths":48,"minCibilScore":680,"minMonthlyIncomeInr":20000,"minAge":21,"maxAge":58,"employmentTypes":["SALARIED","SELF_EMPLOYED"],"maxFoirPct":60,"processingFee":"2.5% + GST","prepaymentCharges":"4% of principal outstanding","terms":"Indicative only. Final terms by lender.","realtimeOffers":true,"redirectUrlTemplate":"https://example.com/apply?ref={applicationNo}&amount={amount}&tenure={tenure}","bureauValidityDays":30,"webhookSecret":"demo-webhook-secret"}'),
 ('lnd_demo_manual','Demo Finance (Assisted)','demo-finance-assisted',1,'MANUAL','NBFC',1,3,
  '{"minAmountInr":100000,"maxAmountInr":1500000,"minCibilScore":650,"minMonthlyIncomeInr":30000,"employmentTypes":["SALARIED","SELF_EMPLOYED"],"processingFee":"As per lender","terms":"Assisted transfer — our team will connect you with the lender.","realtimeOffers":false,"bureauValidityDays":30,"webhookSecret":"demo-webhook-secret"}');

INSERT OR IGNORE INTO `users` (`id`,`email`,`password_hash`,`role`,`admin_role`,`is_active`) VALUES
 ('u_seed_emp','employee@credupe.local','$2a$10$89KQPqHVFqF0q8shmfNwpuKexUhl3dd3ZPGyjN.m39X80HQpZOavq','ADMIN','EMPLOYEE',1);

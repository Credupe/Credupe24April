/** Editorial content for the Individual Unsecured Loans pages. Final terms are always set by the lender. */
export const UL_FEATURES = [
  { icon: "ShieldOff", title: "No collateral required", desc: "Unsecured loans don't need you to pledge property, gold or any other asset as security." },
  { icon: "Zap", title: "Quick digital journey", desc: "Apply online in minutes. Many lenders verify you digitally and disburse within 24–48 hours of approval." },
  { icon: "CalendarRange", title: "Flexible tenure", desc: "Repay over 6 to 60 months (some lenders offer up to 84 months) with a fixed EMI that fits your budget." },
  { icon: "FileCheck2", title: "Minimal documentation", desc: "Basic KYC, income proof and bank statements are usually enough — collected by the lender, not by Credupe." },
  { icon: "Scale", title: "Compare before you choose", desc: "See indicative amounts, rate ranges, EMIs and fees from multiple banks and NBFCs side by side." },
  { icon: "Layers", title: "Use it for any personal need", desc: "Marriage, renovation, education, travel, medical bills, big purchases or consolidating costly debt." },
];

export const UL_ELIGIBILITY = [
  { label: "Age", value: "21 to 60 years (varies by lender)" },
  { label: "Employment", value: "Salaried or self-employed" },
  { label: "Net monthly income (salaried)", value: "Typically ₹15,000 – ₹25,000 or more" },
  { label: "Income (self-employed)", value: "Stable business income with ITR for 1–2 years" },
  { label: "Work experience", value: "Usually 1 year total, 6 months in current job" },
  { label: "Credit score", value: "650+ preferred; 700+ improves rates and approval" },
  { label: "Residence", value: "Indian resident in a lender-serviced PIN code" },
];

export const UL_DOCUMENTS = {
  salaried: ["PAN card", "Aadhaar / passport / voter ID (identity & address)", "Salary slips for the last 3 months", "Bank statements for the last 3–6 months", "Form 16 or employment proof (if requested)", "Recent photograph"],
  selfEmployed: ["PAN card (individual / business)", "Aadhaar or other address proof", "ITR with computation for the last 1–2 years", "Bank statements for the last 6–12 months", "Business proof — GST, Udyam or shop establishment certificate", "Office address proof"],
};

export const UL_CHARGES = [
  { label: "Interest rate", value: "Fixed, typically 10.49% – 24% p.a. depending on your profile and lender" },
  { label: "Processing fee", value: "Usually 0.5% – 3% of the loan amount + GST" },
  { label: "Prepayment / foreclosure", value: "Nil to 5% of outstanding principal; many lenders waive it after 6–12 EMIs" },
  { label: "Late payment / bounce charges", value: "As per lender's schedule of charges" },
  { label: "Stamp duty & documentation", value: "As applicable in your state" },
  { label: "Credupe fee to customers", value: "₹0 — Credupe never charges or collects money from borrowers" },
];

export const UL_TIPS = [
  { title: "Keep your credit score healthy", desc: "Pay EMIs and card bills on time and keep credit card utilisation below 30%." },
  { title: "Borrow what you can repay", desc: "Keep total EMIs within 40–50% of your take-home income (your FOIR)." },
  { title: "Avoid multiple applications", desc: "Many hard enquiries in a short period can lower your score. Compare once on Credupe instead." },
  { title: "Check the full cost, not just the rate", desc: "Compare APR, processing fees and prepayment terms in the lender's Key Fact Statement." },
  { title: "Choose the right tenure", desc: "Longer tenure lowers your EMI but increases total interest paid." },
  { title: "Keep documents ready", desc: "Accurate details and up-to-date income documents speed up the lender's approval." },
];

export const UL_RATE_EXAMPLES = [
  { amount: 100000, rate: 11, months: 24 },
  { amount: 300000, rate: 12, months: 36 },
  { amount: 500000, rate: 12.5, months: 48 },
  { amount: 1000000, rate: 13, months: 60 },
  { amount: 1500000, rate: 13.5, months: 60 },
];

export const UL_FAQS = [
  { q: "What is an individual unsecured loan?", a: "It is a loan given to an individual by a bank or NBFC without any collateral. Approval is based on your income, repayment capacity and credit history. Personal loans, marriage loans, travel loans, medical loans and debt consolidation loans are all individual unsecured loans." },
  { q: "How much can I borrow through Credupe?", a: "Each partner lender sets its own minimum and maximum loan amount, and we show you only the lenders that offer the amount you need. The amount a lender actually offers depends on your income, existing EMIs and credit profile." },
  { q: "Is Credupe a lender?", a: "No. Credupe is a Lending Service Provider (LSP). We help you compare and apply with RBI-regulated banks and NBFCs. Credit decisions, interest rates, sanction and disbursement are made solely by the lender, and loan amounts are credited directly to your bank account by the lender." },
  { q: "Does Credupe charge any fee?", a: "No. Credupe does not charge borrowers any fee and never collects money from customers. Be careful of anyone asking for upfront payments in Credupe's name." },
  { q: "Will checking eligibility affect my credit score?", a: "Credupe checks your credit report once, only with your explicit consent, and reuses it while it is valid so you don't face repeated enquiries. The final hard enquiry, if any, is done by the lender you choose." },
  { q: "Can I get a loan with a low CIBIL score?", a: "Some lenders consider scores from about 650, and a few assess profiles with limited credit history. A lower score usually means a higher rate or a smaller amount. Credupe shows lenders that may still consider you with clear reasons." },
  { q: "What is the minimum salary required?", a: "Most lenders need a net monthly income of ₹15,000 to ₹25,000 for salaried applicants. Requirements vary by lender and city." },
  { q: "How long does disbursement take?", a: "Once the lender approves your application and you sign the loan agreement, funds are usually credited within 24 to 72 hours." },
  { q: "Can I prepay or foreclose my loan?", a: "Yes. Most lenders allow part-prepayment or foreclosure after a lock-in period (often 6–12 EMIs). Charges, if any, are shown in the lender's Key Fact Statement." },
  { q: "Can I use one loan to consolidate my debts?", a: "Yes. Choose 'Debt Consolidation' as the purpose to combine high-cost credit card dues or multiple small loans into one EMI, often at a lower rate." },
  { q: "Can I apply for a top-up later?", a: "Yes. After your loan is disbursed and you build a good repayment record, you can apply for a top-up from your Credupe dashboard." },
  { q: "How do I track my application?", a: "Log in with your mobile number and open your dashboard to see each stage — bureau check, lender matching, lender application, review, approval and disbursement." },
];

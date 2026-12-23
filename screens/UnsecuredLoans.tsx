import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import UnsecuredHero from "@/components/ul/UnsecuredHero";
import LoanPurposesSection from "@/components/ul/LoanPurposesSection";
import TrustStrip from "@/components/ul/TrustStrip";
import LoanSteps from "@/components/ul/JourneySteps";
import { UlIntro, UlFeatures, UlTips } from "@/components/ul/UlInfoSections";
import { UlEligibilityDocs, UlRatesCharges } from "@/components/ul/UlDetailsSections";
import UlFaqs from "@/components/ul/UlFaqs";
import EMICalculator from "@/components/EMICalculator";

const UnsecuredLoans = () => (
  <div className="min-h-screen bg-background">
    <Navbar />
    <UnsecuredHero />
    <div className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-20 pt-8 [&>section]:py-10 [&>section]:md:py-14">
      <TrustStrip />
      <UlIntro />
      <LoanPurposesSection title="Individual Unsecured Loans for every purpose" />
      <UlFeatures />
      <UlEligibilityDocs />
      <UlRatesCharges />
      <LoanSteps />
      <EMICalculator />
      <UlTips />
      <UlFaqs />
      <Footer />
    </div>
  </div>
);

export default UnsecuredLoans;

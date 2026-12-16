import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import UnsecuredHero from "@/components/ul/UnsecuredHero";
import LoanPurposesSection from "@/components/ul/LoanPurposesSection";
import TrustStrip from "@/components/ul/TrustStrip";
import LoanSteps from "@/components/ul/JourneySteps";
import EMICalculator from "@/components/EMICalculator";

const UnsecuredLoans = () => (
  <div className="min-h-screen bg-background">
    <Navbar />
    <div className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-20 [&>section]:py-10 [&>section]:md:py-14">
      <UnsecuredHero />
      <TrustStrip />
      <LoanPurposesSection title="Individual Unsecured Loans for every purpose" />
      <LoanSteps />
      <EMICalculator />
      <Footer />
    </div>
  </div>
);

export default UnsecuredLoans;

import Navbar from "@/components/Navbar";
import UnsecuredHero from "@/components/ul/UnsecuredHero";
import LoanPurposesSection from "@/components/ul/LoanPurposesSection";
import TrustStrip from "@/components/ul/TrustStrip";
import { UlIntro, UlFeatures } from "@/components/ul/UlInfoSections";
import { UlEligibilityDocs } from "@/components/ul/UlDetailsSections";
import JourneySteps from "@/components/ul/JourneySteps";
import UlFaqs from "@/components/ul/UlFaqs";
import DigitalBankingSection from "@/components/DigitalBankingSection";
// import ProductCardsSection from "@/components/ProductCardsSection";
// import CreditCardBanner from "@/components/CreditCardBanner";
import CreditScoreSection from "@/components/CreditScoreSection";
import EMICalculator from "@/components/EMICalculator";
import StatsSection from "@/components/StatsSection";
import BankingPartnersSection from "@/components/BankingPartnersSection";
import BecomePartner from "@/components/BecomePartner";
import WallOfWin from "@/components/WallOfWin";
import Footer from "@/components/Footer";
import { useUIConfigStore } from "@/stores/uiConfigStore";

const Index = () => {
  const { config } = useUIConfigStore();

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <UnsecuredHero />
      <div className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-20 pt-8 [&>section]:py-10 [&>section]:md:py-14">
        <TrustStrip />
        <LoanPurposesSection />
        <UlIntro />
        <UlFeatures />
        <JourneySteps />
        <UlEligibilityDocs />
        <CreditScoreSection />
        <DigitalBankingSection />
        {/* <ProductCardsSection /> */}
        {/* <CreditCardBanner /> */}
        <BecomePartner />
        <EMICalculator />
        <WallOfWin />
        {!config.sections?.hideBankingEcosystem && (
          <>
            <section className="text-center">
              <h2 className="text-3xl md:text-4xl font-bold text-foreground">
                Our Integrated <span className="text-primary">Banking Ecosystem</span>
              </h2>
              <p className="text-muted-foreground mt-2 max-w-2xl mx-auto text-sm">
                A unified platform connecting customers, partners, and financial institutions for seamless lending and credit solutions.
              </p>
            </section>
            <BankingPartnersSection />
          </>
        )}
        {!config.sections?.hideStatsSection && <StatsSection />}
        <UlFaqs limit={6} />
        <Footer />
      </div>
    </div>
  );
};

export default Index;

import Navbar from "@/components/Navbar";
import HeroSection from "@/components/HeroSection";
import FeaturesGrid from "@/components/FeaturesGrid";
import HowItWorks from "@/components/HowItWorks";
import HITLSection from "@/components/HITLSection";
import UseCasesSection from "@/components/UseCasesSection";
import LanguagesSection from "@/components/LanguagesSection";
import CTASection from "@/components/CTASection";
import Footer from "@/components/Footer";
import CursorGlow from "@/components/CursorGlow";

import ShowcaseSection from "@/components/ShowcaseSection";

const Index = () => {
  return (
    <div className="min-h-screen bg-background relative overflow-x-hidden">
      <CursorGlow />
      <Navbar />
      <HeroSection />
      <FeaturesGrid />
      <HITLSection />
      <HowItWorks />
      <UseCasesSection />
      <LanguagesSection />
      <ShowcaseSection />
      <CTASection />
      <Footer />
    </div>
  );
};

export default Index;

import { useRef } from "react";
import { AudienceSection } from "./home/AudienceSection";
import { FaqSection } from "./home/FaqSection";
import { FinalCta } from "./home/FinalCta";
import { Footer } from "./home/Footer";
import { Header } from "./home/Header";
import { Hero } from "./home/Hero";
import { ModesSection } from "./home/ModesSection";
import { RoadmapSection } from "./home/RoadmapSection";
import { StepsSection } from "./home/StepsSection";
import { TrustStrip } from "./home/TrustStrip";
import { useReveal } from "./home/useReveal";
import { WhySection } from "./home/WhySection";
import "./HomeScreen.css";

/** Product landing page shown at the route with no room id. */
export function HomeScreen({ onStart }: { onStart: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useReveal(rootRef);

  return (
    <div className="lp" ref={rootRef}>
      <Header onStart={onStart} />
      <main>
        <Hero onStart={onStart} />
        <WhySection />
        <AudienceSection />
        <StepsSection />
        <ModesSection />
        <TrustStrip />
        <RoadmapSection />
        <FaqSection />
        <FinalCta onStart={onStart} />
      </main>
      <Footer />
    </div>
  );
}

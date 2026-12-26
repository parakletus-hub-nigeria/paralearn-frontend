import "./home/home.css";
import "./home/pages.css";
import "./home/services.css";
import HomeNav from "./home/HomeNav";
import MarksStory from "./home/MarksStory";
import TermMap from "./home/TermMap";
import PortalSection from "./home/PortalSection";
import SabiNoteSection from "./home/SabiNoteSection";
import CbtSection from "./home/CbtSection";
import ResultsSection from "./home/ResultsSection";
import ClaimSchool from "./home/ClaimSchool";
import HomeFooter from "./home/HomeFooter";

/** Without JavaScript the story reads as a plain page. */
const NO_SCRIPT = `.pl-story{height:auto!important}.pl-view{position:static!important;height:auto!important;padding-bottom:60px}
.pl-canvas{display:none}.pl-hero,.pl-steps,.pl-step{position:static!important;opacity:1!important;width:auto!important}
.pl-hero{padding-top:120px!important}.pl-step{color:#1b1430!important;padding:24px 4.5vw!important}`;

export default function LandingPage() {
  return (
    <div className="pl-home">
      <noscript><style>{NO_SCRIPT}</style></noscript>
      <HomeNav tally />
      <main>
        <MarksStory />
        <TermMap />
        <PortalSection />
        <SabiNoteSection />
        <CbtSection />
        <ResultsSection />
        <ClaimSchool />
      </main>
      <HomeFooter />
    </div>
  );
}

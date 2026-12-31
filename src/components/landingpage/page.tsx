import "./home/home.css";
import "./home/pages.css";
import HomeNav from "./home/HomeNav";
import MarksStory from "./home/MarksStory";
import NumbersStory from "./home/NumbersStory";
import HomeFooter from "./home/HomeFooter";

/** Without JavaScript the story reads as a plain page. */
const NO_SCRIPT = `.pl-story{height:auto!important}.pl-view{position:static!important;height:auto!important;padding-bottom:60px}
.pl-canvas{display:none}.pl-hero,.pl-steps,.pl-step{position:static!important;opacity:1!important;width:auto!important}
.pl-hero{padding-top:120px!important}.pl-step{color:#1b1430!important;padding:24px 4.5vw!important}
.nm,.nm-view{height:auto!important}.nm-view{position:static!important}.nm canvas,.nm-anchor{display:none}
.nm-words{position:static!important;visibility:visible!important;opacity:1!important;width:auto!important;margin:0!important;padding:36px 4.5vw}`;

export default function LandingPage() {
  return (
    <div className="pl-home">
      <noscript><style>{NO_SCRIPT}</style></noscript>
      <HomeNav tally />
      <main>
        <MarksStory />
        <NumbersStory />
      </main>
      <HomeFooter />
    </div>
  );
}

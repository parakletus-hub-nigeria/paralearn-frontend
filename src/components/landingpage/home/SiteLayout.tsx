import "./home.css";
import "./pages.css";
import HomeNav from "./HomeNav";
import HomeFooter from "./HomeFooter";

/** Without JavaScript the drawn stories read as plain pages. */
const NO_SCRIPT = `.zo,.zo-view,.ab,.ab-view{height:auto!important;position:static!important}.zo,.ab{margin-top:0!important}.zo canvas,.ab canvas,.zo-anchor{display:none}
.zo-slab,.ab-words{position:static!important;transform:none!important;opacity:1!important;width:auto!important;translate:none!important;padding:48px 4.5vw!important}
.ab-words{color:#1b1430!important}.ab-go .pl-link{color:#1b1430}`;

/** Shell for the public pages drawn in the pen-and-paper style. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="pl-home">
      <noscript><style>{NO_SCRIPT}</style></noscript>
      <HomeNav />
      <main id="main" className="pl-main">{children}</main>
      <HomeFooter />
    </div>
  );
}

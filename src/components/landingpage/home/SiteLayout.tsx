import "./home.css";
import "./pages.css";
import HomeNav from "./HomeNav";
import HomeFooter from "./HomeFooter";

/** Shell for the public pages drawn in the pen-and-paper style. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="pl-home">
      <HomeNav />
      <main id="main" className="pl-main">{children}</main>
      <HomeFooter />
    </div>
  );
}

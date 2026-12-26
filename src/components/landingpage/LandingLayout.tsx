import "./home/home.css";
import "./home/pages.css";
import HomeNav from "./home/HomeNav";
import HomeFooter from "./home/HomeFooter";
import { GradientSection } from "@/components/GradientSection";

interface LandingLayoutProps {
  children: React.ReactNode;
  className?: string;
}

/** Legal, help and other text pages: the shared header and footer around their existing layout. */
export function LandingLayout({ children, className }: LandingLayoutProps) {
  return (
    <GradientSection className={className ?? "min-h-screen"}>
      <div className="pl-home"><HomeNav /></div>
      <main id="main" className="pt-24 pb-12">{children}</main>
      <div className="pl-home"><HomeFooter /></div>
    </GradientSection>
  );
}

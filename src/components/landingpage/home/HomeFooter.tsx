import Link from "next/link";

const links = [
  ["Product", "/product"], ["Computer tests", "/cbt"], ["Exam hall", "/take"], ["Developer API", "/cbt/api-docs"],
  ["About", "/about"], ["Contact", "/contact"],
  ["Privacy", "/privacy"], ["Terms", "/terms"], ["Security", "/security"], ["Cookies", "/cookies"],
] as const;

export default function HomeFooter() {
  return (
    <footer className="pl-footer">
      <address>
        <a href="https://wa.me/2348148876125" target="_blank" rel="noopener noreferrer">WhatsApp +234 814 887 6125</a>
        <a href="mailto:paralearn.io@gmail.com">paralearn.io@gmail.com</a>
        <span>Port Harcourt, Rivers State</span>
      </address>
      <nav aria-label="Footer">
        {links.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}
      </nav>
      <div className="pl-legal">
        <span>© {new Date().getFullYear()} ParaLearn</span>
        <a href="https://x.com/paralearn" target="_blank" rel="noopener noreferrer">X</a>
        <a href="https://www.instagram.com/paralearn.io" target="_blank" rel="noopener noreferrer">Instagram</a>
        <a href="https://www.linkedin.com/company/paralearn/" target="_blank" rel="noopener noreferrer">LinkedIn</a>
      </div>
    </footer>
  );
}

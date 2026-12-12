import { EB_Garamond, Familjen_Grotesk } from "next/font/google";
import { BrowseShell } from "./browse-shell";
import "../../pieces-4/catalogue.css";
import "../rail.css";
import "./browse.css";

const serif = EB_Garamond({ variable: "--font-fs-garamond", subsets: ["latin"], style: ["normal", "italic"] });
const sans = Familjen_Grotesk({ variable: "--font-fs-familjen", subsets: ["latin"] });

export default function BrowseLayout({ children }: { children: React.ReactNode }) {
  return <div className={serif.variable + " " + sans.variable}><BrowseShell>{children}</BrowseShell></div>;
}

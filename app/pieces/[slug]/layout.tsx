import { EB_Garamond, Familjen_Grotesk } from "next/font/google";
import "../_catalogue/catalogue.css";
import "../_catalogue/product.css";

const serif = EB_Garamond({ variable: "--catalogue-serif", subsets:["latin"], style:["normal","italic"] });
const sans = Familjen_Grotesk({ variable: "--catalogue-sans", subsets:["latin"] });
export default function PiecesLayout({children}: {children: React.ReactNode}) {
  return <div className={serif.variable + " " + sans.variable}>{children}</div>;
}

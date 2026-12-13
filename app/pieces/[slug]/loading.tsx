import Link from "next/link";
import "../_catalogue/product.css";

export default function LoadingPiece() {
  return <main className="pd pd-loading" aria-busy="true">
    <Link href="/pieces" className="pd-brand">Fallen Saints</Link>
    <p role="status">Opening piece…</p>
  </main>;
}

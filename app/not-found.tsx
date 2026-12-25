import Link from "next/link";

export default function NotFound() {
  return (
    <div style={{ minHeight: "60vh", display: "grid", placeItems: "center", textAlign: "center", fontFamily: "inherit" }}>
      <div>
        <h1 style={{ marginBottom: 8 }}>Not found</h1>
        <p>That page or item doesn&apos;t exist.</p>
        <Link href="/">Back to the dashboard</Link>
      </div>
    </div>
  );
}

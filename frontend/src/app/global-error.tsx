"use client";

// Replaces the root layout when it crashes, so it must render its own <html>/<body> and cannot rely on global styles.
export default function GlobalError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, textAlign: "center" }}>
        <div>
          <h1 style={{ fontSize: 20 }}>ViralLens hit an unexpected error</h1>
          <p style={{ color: "#52525b", fontSize: 14 }}>Please try again. Your documents are not affected.</p>
          <button
            onClick={() => retry()}
            style={{ marginTop: 12, padding: "8px 16px", borderRadius: 8, border: 0, background: "#4f46e5", color: "#fff", cursor: "pointer" }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}

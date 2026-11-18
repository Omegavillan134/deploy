"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#f4faf4", margin: 0 }}>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div style={{ background: "#fff", border: "1px solid #e8f5e9", borderRadius: 18, padding: 40, maxWidth: 420, textAlign: "center" }}>
            <h1 style={{ color: "#14532d", margin: "0 0 8px" }}>Something went wrong</h1>
            <p style={{ color: "#5f6b76", fontSize: 14 }}>We couldn’t load the application. Please try again in a moment.</p>
            <button
              onClick={reset}
              style={{ marginTop: 20, background: "#1b5e20", color: "#fff", border: "none", borderRadius: 999, padding: "10px 28px", fontWeight: 700, cursor: "pointer" }}
            >
              Reload application
            </button>
            <p><a href="/login" style={{ color: "#1b5e20", fontWeight: 700 }}>Back to login</a></p>
          </div>
        </div>
      </body>
    </html>
  );
}

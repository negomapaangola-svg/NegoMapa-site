"use client"

export default function ErroGlobal({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="pt-AO">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, padding: "16px", background: "#ffffff", color: "#0f172a" }}>
        <main style={{ maxWidth: "36rem", margin: "4rem auto" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600 }}>Algo correu mal</h1>
          <p>Não foi possível carregar a aplicação. Tente novamente.</p>
          {error.digest && <p style={{ fontSize: "0.75rem", color: "#64748b" }}>Código de referência: {error.digest}</p>}
          <button
            type="button"
            onClick={() => reset()}
            style={{ minHeight: "2.75rem", padding: "0 1rem", borderRadius: "0.75rem", background: "#0f172a", color: "#ffffff", border: 0, fontWeight: 600 }}
          >
            Tentar novamente
          </button>
        </main>
      </body>
    </html>
  )
}

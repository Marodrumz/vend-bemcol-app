export default function Dashboard() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="card">
        <h2 className="text-xl font-semibold mb-2">Buy Token</h2>
        <p>Lookup your meter, get a quote, pay, and receive your STS token instantly.</p>
      </div>
      <div className="card">
        <h2 className="text-xl font-semibold mb-2">Brand Themes</h2>
        <p>Brand adapts by meter prefix (Hexing/STRON/Conlog/Mojec/Momas) or manual selection.</p>
      </div>
    </div>
  )
}

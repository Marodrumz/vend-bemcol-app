import { Outlet, Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../state/auth'

export default function App() {
  const { accessToken, logout } = useAuthStore()
  const navigate = useNavigate()
  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-50">
      <header className="sticky top-0 z-50 border-b border-neutral-200 dark:border-neutral-800 bg-white/70 dark:bg-neutral-900/60 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2">
            <img src="/brands/hexing-light.png" className="h-8" alt="Logo" />
            <span className="font-semibold">Vend Bemcol</span>
          </Link>
          <nav className="flex items-center gap-4">
            <Link to="/dashboard" className="link">Home</Link>
            <Link to="/meter-lookup" className="link">Buy</Link>
            <Link to="/history" className="link">History</Link>
            {/*<Link to="/admin" className="link">Admin</Link>*/}
            {accessToken ? <button className="btn" onClick={() => { logout(); navigate('/login'); }}>Logout</button> : <Link to="/login" className="btn">Login</Link>}
          </nav>
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-4 py-6">
        <Outlet/>
      </main>
    </div>
  )
}

import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const nav = [
  { to: "/", label: "Home" },
  { to: "/search", label: "Search" },
  { to: "/my-books", label: "My Books" },
  { to: "/admin", label: "Admin Panel" },
];

export function Layout({ children }) {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-semibold">Smart Library</Link>
          <nav className="flex items-center gap-2">
            {nav.map((n) => (
              <NavLink key={n.to} to={n.to} className={({ isActive }) => `rounded-lg px-3 py-2 text-sm ${isActive ? "bg-slate-900 text-white" : "hover:bg-slate-100"}`}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {!user ? (
              <Link to="/login" className="rounded-lg bg-blue-600 px-3 py-2 text-sm text-white">Login</Link>
            ) : (
              <>
                <span className="text-sm">{user.name}</span>
                <button onClick={logout} className="rounded-lg border px-3 py-2 text-sm">Logout</button>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}

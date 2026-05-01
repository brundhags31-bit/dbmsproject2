import { useEffect, useState } from "react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";

export default function HomePage() {
  const { user } = useAuth();
  const [rec, setRec] = useState([]);
  const [eco, setEco] = useState(null);

  useEffect(() => {
    if (!user) return;
    api.get("/recommend/me").then((r) => setRec(r.data.recommendations || [])).catch(() => {});
    api.get("/books/me/eco-score").then((r) => setEco(r.data)).catch(() => {});
  }, [user]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h1 className="text-3xl font-bold">Smart Library Management System</h1>
        <p className="mt-2 text-slate-600">Modern DBMS-backed digital library with analytics, recommendations, QR workflows, and real-time availability.</p>
      </section>

      {eco && (
        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl bg-emerald-50 p-4"><p className="text-sm">Eco Score</p><p className="text-2xl font-bold">{eco.ecoScore}</p></div>
          <div className="rounded-xl bg-blue-50 p-4"><p className="text-sm">Paper Saved (pages)</p><p className="text-2xl font-bold">{eco.paperSavedPages}</p></div>
          <div className="rounded-xl bg-violet-50 p-4"><p className="text-sm">Total Borrows</p><p className="text-2xl font-bold">{eco.borrowCount}</p></div>
        </section>
      )}

      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="mb-3 text-xl font-semibold">Recommended for You</h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {rec.map((b) => (
            <div key={b.book_id} className="rounded-lg border p-3">
              <p className="font-medium">{b.title}</p>
              <p className="text-sm text-slate-600">{b.author}</p>
              <p className="mt-1 text-xs">{b.category}</p>
            </div>
          ))}
          {!rec.length && <p className="text-slate-600">Login and borrow books to get recommendations.</p>}
        </div>
      </section>
    </div>
  );
}

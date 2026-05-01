import { useEffect, useState } from "react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { Scanner } from "@yudiel/react-qr-scanner";

export default function MyBooksPage() {
  const { user } = useAuth();
  const [borrows, setBorrows] = useState([]);
  const [fines, setFines] = useState([]);
  const [showScanner, setShowScanner] = useState(false);

  async function load() {
    const [b, f] = await Promise.all([api.get("/borrows/me"), api.get("/borrows/me/fines")]);
    setBorrows(b.data.borrows || []);
    setFines(f.data.fines || []);
  }

  useEffect(() => {
    if (user) load();
  }, [user]);

  async function returnBook(borrow_id) {
    await api.post("/borrows/return", { borrow_id });
    await load();
  }

  async function onScan(raw) {
    try {
      const data = JSON.parse(raw?.[0]?.rawValue || "{}");
      if (data.action === "RETURN" && data.borrow_id) {
        await api.post("/borrows/return", { borrow_id: Number(data.borrow_id) });
      } else if (data.action === "ISSUE" && data.book_id) {
        await api.post("/borrows/issue", { book_id: Number(data.book_id) });
      }
      await load();
      setShowScanner(false);
    } catch {}
  }

  if (!user) return <p>Please login.</p>;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold">My Books</h2>
        <button className="rounded-lg border px-3 py-2" onClick={() => setShowScanner((s) => !s)}>QR Scan Issue/Return</button>
      </div>
      {showScanner && (
        <div className="max-w-md overflow-hidden rounded-xl border bg-white p-3">
          <Scanner onScan={onScan} />
        </div>
      )}
      <div className="grid gap-3">
        {borrows.map((r) => (
          <div key={r.borrow_id} className="rounded-xl bg-white p-4 shadow-sm">
            <p className="font-semibold">{r.title}</p>
            <p className="text-sm text-slate-600">Issued: {String(r.issue_date).slice(0, 10)} | Due: {String(r.due_date).slice(0, 10)}</p>
            <p className="text-sm">Status: {r.status}</p>
            {r.status === "ISSUED" && <button onClick={() => returnBook(r.borrow_id)} className="mt-2 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm text-white">Return</button>}
          </div>
        ))}
      </div>
      <div className="rounded-xl bg-white p-4 shadow-sm">
        <h3 className="mb-2 text-lg font-semibold">Fines</h3>
        {fines.map((f) => <p key={f.fine_id} className="text-sm">{f.title}: ₹{f.amount} ({f.status})</p>)}
        {!fines.length && <p className="text-sm text-slate-600">No fines</p>}
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { io } from "socket.io-client";

const socket = io(import.meta.env.VITE_SOCKET_URL || "http://localhost:5000");

export default function SearchPage() {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState("");

  async function load() {
    const { data } = await api.get("/books", { params: { q, category } });
    setBooks(data.books || []);
  }

  useEffect(() => {
    load();
    api.get("/books/categories").then((r) => setCategories(r.data.categories || []));
  }, []);

  useEffect(() => {
    const fn = (payload) => {
      setBooks((prev) => prev.map((b) => (b.book_id === payload.book_id ? { ...b, ...payload } : b)));
    };
    socket.on("bookAvailability", fn);
    return () => socket.off("bookAvailability", fn);
  }, []);

  async function issue(book_id) {
    await api.post("/borrows/issue", { book_id, loan_days: 14 });
    await load();
  }

  async function voiceSearch() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return alert("Speech recognition is not supported in this browser.");
    const rec = new SR();
    rec.lang = "en-US";
    rec.onresult = (ev) => setQ(ev.results[0][0].transcript || "");
    rec.start();
  }

  const canIssue = useMemo(() => !!user, [user]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input className="min-w-64 flex-1 rounded-lg border p-2" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by title, author, category..." />
        <select className="rounded-lg border p-2" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <button className="rounded-lg border px-3" onClick={load}>Search</button>
        <button className="rounded-lg border px-3" onClick={voiceSearch}>Voice Search</button>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {books.map((b) => (
          <div key={b.book_id} className="rounded-xl bg-white p-4 shadow-sm">
            <p className="font-semibold">{b.title}</p>
            <p className="text-sm text-slate-600">{b.author}</p>
            <p className="mt-1 text-xs">{b.category}</p>
            <p className="mt-2 text-sm">Available: <b>{b.available_copies}/{b.total_copies}</b></p>
            <button disabled={!canIssue || b.available_copies < 1} onClick={() => issue(b.book_id)} className="mt-3 rounded-lg bg-blue-600 px-3 py-1.5 text-sm text-white disabled:cursor-not-allowed disabled:bg-slate-300">
              Issue
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

export default function AdminPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [mostBorrowed, setMostBorrowed] = useState([]);
  const [activeUsers, setActiveUsers] = useState([]);

  async function load() {
    const [o, m, a] = await Promise.all([
      api.get("/analytics/overview"),
      api.get("/analytics/most-borrowed"),
      api.get("/analytics/active-users"),
    ]);
    setOverview(o.data.totals);
    setMostBorrowed(m.data.items || []);
    setActiveUsers(a.data.items || []);
  }

  useEffect(() => {
    if (user?.role === "ADMIN" || user?.role === "LIBRARIAN") load();
  }, [user]);

  if (!(user?.role === "ADMIN" || user?.role === "LIBRARIAN")) return <p>Admin/Librarian access only.</p>;

  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-semibold">Admin Dashboard</h2>
      {overview && (
        <div className="grid gap-3 md:grid-cols-4">
          <Card title="Books" value={overview.books} />
          <Card title="Users" value={overview.users} />
          <Card title="Active Issues" value={overview.activeIssues} />
          <Card title="Unpaid Fines" value={`₹${overview.unpaidFines}`} />
        </div>
      )}
      <div className="rounded-xl bg-white p-4 shadow-sm">
        <h3 className="mb-2 font-semibold">Most Borrowed Books</h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={mostBorrowed}>
              <XAxis dataKey="title" hide />
              <YAxis />
              <Tooltip />
              <Bar dataKey="borrow_count" fill="#2563eb" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="rounded-xl bg-white p-4 shadow-sm">
        <h3 className="mb-2 font-semibold">Active Users</h3>
        {activeUsers.map((u) => <p key={u.user_id} className="text-sm">{u.name} - {u.borrow_count} borrows</p>)}
      </div>
    </div>
  );
}

function Card({ title, value }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <p className="text-sm text-slate-600">{title}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}

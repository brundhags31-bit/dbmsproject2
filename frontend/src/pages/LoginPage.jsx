import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [mode, setMode] = useState("login");
  const [error, setError] = useState("");
  const { login } = useAuth();
  const nav = useNavigate();

  async function submit(e) {
    e.preventDefault();
    setError("");
    try {
      const url = mode === "login" ? "/auth/login" : "/auth/register";
      const payload = mode === "login" ? { email, password } : { name, email, password };
      const { data } = await api.post(url, payload);
      login(data);
      nav("/");
    } catch (e) {
      setError(e?.response?.data?.error || "Failed");
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl bg-white p-6 shadow-sm">
      <h1 className="mb-4 text-2xl font-semibold">{mode === "login" ? "Login" : "Register"}</h1>
      <form onSubmit={submit} className="space-y-3">
        {mode === "register" && <input className="w-full rounded-lg border p-2" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />}
        <input className="w-full rounded-lg border p-2" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="w-full rounded-lg border p-2" placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="w-full rounded-lg bg-blue-600 p-2 text-white">{mode === "login" ? "Login" : "Create account"}</button>
      </form>
      <button onClick={() => setMode(mode === "login" ? "register" : "login")} className="mt-3 text-sm text-blue-600">
        {mode === "login" ? "New user? Register" : "Already have account? Login"}
      </button>
    </div>
  );
}

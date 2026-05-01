import { createContext, useContext, useMemo, useState } from "react";

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem("slms_user");
    return raw ? JSON.parse(raw) : null;
  });

  const login = ({ user, token }) => {
    localStorage.setItem("slms_token", token);
    localStorage.setItem("slms_user", JSON.stringify(user));
    setUser(user);
  };

  const logout = () => {
    localStorage.removeItem("slms_token");
    localStorage.removeItem("slms_user");
    setUser(null);
  };

  const value = useMemo(() => ({ user, login, logout }), [user]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used in AuthProvider");
  return v;
}

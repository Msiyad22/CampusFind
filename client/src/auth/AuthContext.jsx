import { useCallback, useEffect, useMemo, useState } from "react";
import { clearSession, getCurrentUser, loginUser, readSession, registerUser, saveSession } from "../lib/authApi";

import AuthContext from "./AuthContextValue";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => readSession());
  const [isLoading, setIsLoading] = useState(() => Boolean(readSession()));

  const endSession = useCallback(() => {
    clearSession();
    setToken(null);
    setUser(null);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    let active = true;

    if (!token) return () => {
      active = false;
    };

    getCurrentUser(token)
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser);
      })
      .catch(() => {
        if (active) endSession();
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [endSession, token]);

  const acceptSession = useCallback((result) => {
    saveSession(result.token);
    setToken(result.token);
    setUser(result.user);
    setIsLoading(false);
  }, []);

  const login = useCallback(async (credentials) => {
    const result = await loginUser(credentials);
    acceptSession(result);
    return result.user;
  }, [acceptSession]);

  const register = useCallback(async (details) => {
    const result = await registerUser(details);
    acceptSession(result);
    return result.user;
  }, [acceptSession]);

  const value = useMemo(
    () => ({ user, token, isLoading, login, register, logout: endSession }),
    [endSession, isLoading, login, register, token, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

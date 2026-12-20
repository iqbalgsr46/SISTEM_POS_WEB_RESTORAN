"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

const CustomerAuthContext = createContext({
  customer: null,
  loading: true,
  refreshCustomer: async () => null,
  setCustomer: () => {},
  logout: async () => {},
});

export function CustomerAuthProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshCustomer = useCallback(async () => {
    try {
      const response = await fetch("/api/customer/me", {
        method: "GET",
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!response.ok) {
        setCustomer(null);
        return null;
      }
      const data = await response.json();
      setCustomer(data.customer || null);
      return data.customer || null;
    } catch {
      setCustomer(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCustomer();
  }, [refreshCustomer]);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/customer/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } finally {
      setCustomer(null);
    }
  }, []);

  return (
    <CustomerAuthContext.Provider value={{ customer, loading, refreshCustomer, setCustomer, logout }}>
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  return useContext(CustomerAuthContext);
}

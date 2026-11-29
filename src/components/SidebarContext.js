"use client";

import React, { createContext, useContext, useState, useEffect, Suspense, useCallback } from "react";
import { usePathname } from "next/navigation";

const SidebarContext = createContext({
  isOpen: false,
  toggle: () => {},
  open: () => {},
  close: () => {},
});

function PathnameWatcher({ onClose }) {
  const pathname = usePathname();
  useEffect(() => {
    onClose();
  }, [pathname, onClose]);
  return null;
}

export function SidebarProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);

  // Prevent background scrolling when mobile drawer is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const toggle = useCallback(() => setIsOpen((prev) => !prev), []);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  return (
    <SidebarContext.Provider value={{ isOpen, toggle, open, close }}>
      <Suspense fallback={null}>
        <PathnameWatcher onClose={close} />
      </Suspense>
      {children}
    </SidebarContext.Provider>
  );
}

export function useSidebar() {
  return useContext(SidebarContext);
}

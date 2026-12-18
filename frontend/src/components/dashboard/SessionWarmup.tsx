"use client";

import { useEffect } from "react";
import { warmAccessToken } from "@/lib/session-cache";

/** Aquece o JWT em background pra o primeiro clique não esperar getSession(). */
export function SessionWarmup() {
  useEffect(() => {
    warmAccessToken();
  }, []);
  return null;
}

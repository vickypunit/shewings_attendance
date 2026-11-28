"use client";

import { useCallback, useEffect, useState } from "react";
import { getMyAttendance, type MyAttendance } from "@/services/attendance-api";

export function useMyAttendance(month?: string) {
  const [data, setData] = useState<MyAttendance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    const res = await getMyAttendance(month);
    if (res.ok) {
      setData(res.data);
      setError(null);
    } else {
      setError(res.error.message);
    }
    setLoading(false);
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  return { data, error, loading, reload: load };
}

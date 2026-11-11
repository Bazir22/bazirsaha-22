import { useCallback, useEffect, useState } from "react";

const KEY = "hs_admin_pin";

/** Remembers the admin PIN on this device. The server re-checks it on every action. */
export function useAdminPin() {
  const [pin, setPinState] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setPinState(localStorage.getItem(KEY));
    setReady(true);
  }, []);

  const setPin = useCallback((value: string | null) => {
    if (value) localStorage.setItem(KEY, value);
    else localStorage.removeItem(KEY);
    setPinState(value);
  }, []);

  return { pin, setPin, ready };
}

import { useCallback, useEffect, useState } from "react";

const KEY = "hs_admin_pin";
const EVENT = "hs-admin-change";

/** Remembers the admin PIN on this device. The server re-checks it on every action. */
export function useAdminPin() {
  const [pin, setPinState] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => setPinState(localStorage.getItem(KEY));
    sync();
    setReady(true);
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setPin = useCallback((value: string | null) => {
    if (value) localStorage.setItem(KEY, value);
    else localStorage.removeItem(KEY);
    setPinState(value);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { pin, setPin, ready };
}

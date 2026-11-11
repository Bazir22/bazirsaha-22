import { useEffect, useState } from "react";
import { getLastName, getMySignups, subscribeDevice } from "@/lib/device";

export function useDevice() {
  const [mine, setMine] = useState<string[]>([]);
  const [lastName, setLast] = useState("");

  useEffect(() => {
    const sync = () => {
      setMine(getMySignups());
      setLast(getLastName());
    };
    sync();
    return subscribeDevice(sync);
  }, []);

  return { mine, lastName };
}

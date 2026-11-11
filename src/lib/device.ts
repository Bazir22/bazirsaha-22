// Per-device identity without accounts: a random token proves "I added this name",
// so only the same phone can remove itself from a match.

const TOKEN_KEY = "hs_device_token";
const MINE_KEY = "hs_my_signups";
const NAME_KEY = "hs_last_name";
const EVENT = "hs-device-change";

function randomToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function getDeviceToken() {
  let t = localStorage.getItem(TOKEN_KEY);
  if (!t) {
    t = randomToken();
    localStorage.setItem(TOKEN_KEY, t);
  }
  return t;
}

export function getMySignups(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(MINE_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function saveMine(ids: string[]) {
  localStorage.setItem(MINE_KEY, JSON.stringify(ids.slice(-200)));
  window.dispatchEvent(new Event(EVENT));
}

export function addMySignup(id: string) {
  saveMine([...getMySignups().filter((x) => x !== id), id]);
}

export function removeMySignup(id: string) {
  saveMine(getMySignups().filter((x) => x !== id));
}

export function getLastName() {
  return localStorage.getItem(NAME_KEY) ?? "";
}

export function setLastName(name: string) {
  localStorage.setItem(NAME_KEY, name);
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeDevice(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

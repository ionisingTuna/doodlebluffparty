// Remembers which player this phone is in each room, so a refresh drops you back in.
export interface Creds {
  playerId: string;
  token: string;
}

const key = (code: string) => `party-room:${code}`;

export function loadCreds(code: string): Creds | null {
  try {
    const raw = window.localStorage.getItem(key(code));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "playerId" in parsed &&
      "token" in parsed &&
      typeof parsed.playerId === "string" &&
      typeof parsed.token === "string"
    ) {
      return { playerId: parsed.playerId, token: parsed.token };
    }
  } catch {
    // Storage blocked or corrupted: treat as a new visitor.
  }
  return null;
}

export function saveCreds(code: string, creds: Creds) {
  try {
    window.localStorage.setItem(key(code), JSON.stringify(creds));
  } catch {
    // Without storage the player simply can't rejoin after a refresh.
  }
}

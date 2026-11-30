import { buildSeed, type MockStore } from "@/lib/mock/seed";

declare global {
  var __monologMockStore: MockStore | undefined;
}

/** One store per server process, shared across requests and hot reloads. Restarting the server resets it. */
export function getMockStore(): MockStore {
  if (!globalThis.__monologMockStore) {
    globalThis.__monologMockStore = { ...buildSeed(), files: new Map() };
  }
  return globalThis.__monologMockStore;
}

export function resetMockStore() {
  globalThis.__monologMockStore = undefined;
}

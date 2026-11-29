import { beforeEach, describe, expect, it } from "vitest";
import { createMockClient } from "./client";
import { MOCK_USER_ID } from "./mode";
import { buildSeed } from "./seed";
import { resetMockStore } from "./store";
import { computeAnalytics } from "../analytics";
import { deriveMaintenanceState, todayInTokyo } from "../event-schema";

beforeEach(() => resetMockStore());

describe("mock query builder", () => {
  it("filters, sorts, paginates and counts like PostgREST", async () => {
    const db = createMockClient();
    const page = await db.from("items").select("id,name,kind", { count: "exact" }).eq("user_id", MOCK_USER_ID).eq("kind", "music").order("created_at", { ascending: true }).range(0, 1);
    expect(page.count).toBe(4);
    expect((page.data as Array<{ name: string }>).length).toBe(2);
    expect(Object.keys((page.data as object[])[0])).toEqual(["id", "name", "kind"]);
  });

  it("supports the or() search, tag contains, and in()", async () => {
    const db = createMockClient();
    const search = await db.from("items").select("id,name").or("name.ilike.%stratocaster%,note.ilike.%stratocaster%");
    expect((search.data as unknown[]).length).toBe(1);
    const tagged = await db.from("items").select("id").contains("tags", ["ギター"]);
    expect((tagged.data as unknown[]).length).toBe(2);
    const some = await db.from("items").select("id").in("id", ["10000000-0000-4000-8000-000000000001", "nope"]);
    expect((some.data as unknown[]).length).toBe(1);
  });

  it("insert → select(returning) → update → delete, with cascade", async () => {
    const db = createMockClient();
    const created = await db.from("items").insert({ user_id: MOCK_USER_ID, name: "新しい本", kind: "book" }).select("id,name,status,tags").single();
    const item = created.data as { id: string; status: string; tags: string[] };
    expect(item).toMatchObject({ name: "新しい本", status: "owned", tags: [] });
    const updated = await db.from("items").update({ rating: 4 }).eq("id", item.id).select("id,rating").single();
    expect((updated.data as { rating: number }).rating).toBe(4);
    await db.from("item_events").insert({ user_id: MOCK_USER_ID, item_id: item.id, type: "note", title: "x" });
    await db.from("items").delete().eq("id", item.id);
    expect(((await db.from("items").select("id").eq("id", item.id)).data as unknown[]).length).toBe(0);
    expect(((await db.from("item_events").select("id").eq("item_id", item.id)).data as unknown[]).length).toBe(0);
  });

  it("single() errors on zero rows while maybeSingle() returns null", async () => {
    const db = createMockClient();
    expect((await db.from("items").select("id").eq("id", "missing").single()).error?.code).toBe("PGRST116");
    expect(await db.from("items").select("id").eq("id", "missing").maybeSingle()).toMatchObject({ data: null, error: null });
  });

  it("rejects what the real schema rejects", async () => {
    const db = createMockClient();
    expect((await db.from("items").insert({ user_id: MOCK_USER_ID, name: "  " })).error?.code).toBe("23514");
    expect((await db.from("item_events").insert({ user_id: MOCK_USER_ID, item_id: "nope", type: "note", title: "x" })).error?.code).toBe("23503");
    expect((await db.from("item_events").insert({ user_id: MOCK_USER_ID, item_id: "10000000-0000-4000-8000-000000000001", type: "use", title: "x", next_due_on: "2030-01-01" })).error?.code).toBe("23514");
  });
});

describe("mock rpc", () => {
  it("converts a wishlist item to owned once, then refuses", async () => {
    const db = createMockClient();
    const id = "10000000-0000-4000-8000-000000000006";
    const first = await db.rpc("record_item_transition", { p_item_id: id, p_type: "purchase", p_occurred_on: "2026-11-29", p_title: "購入", p_amount_yen: 398000, p_note: "" });
    expect(first.error).toBeNull();
    const item = (await db.from("items").select("status,wish_price_yen").eq("id", id).single()).data as { status: string; wish_price_yen: number };
    expect(item).toEqual({ status: "owned", wish_price_yen: 398000 });
    expect((await db.rpc("record_item_transition", { p_item_id: id, p_type: "purchase", p_occurred_on: "2026-11-29", p_title: "購入" })).error?.code).toBe("P0002");
  });
});

describe("seed data exercises every feature", () => {
  const today = todayInTokyo();
  const seed = buildSeed(new Date(`${today}T00:00:00Z`));

  it("has overdue and due-soon maintenance, a wishlist with prices, and a sold item", () => {
    const states = seed.items.map((item) => deriveMaintenanceState(seed.item_events.filter((e) => e.item_id === item.id), today).status);
    expect(states).toContain("overdue");
    expect(states).toContain("due_soon");
    expect(seed.items.some((item) => item.status === "wishlist" && item.wish_price_yen !== null)).toBe(true);
    expect(seed.item_events.some((event) => event.type === "sale")).toBe(true);
  });

  it("produces non-trivial analytics, including a coverage warning for a missing amount", () => {
    const summary = computeAnalytics(seed.items, seed.item_events, { granularity: "month" });
    expect(summary.totals.purchase).toBeGreaterThan(0);
    expect(summary.totals.recordedValue).toBeGreaterThan(0);
    expect(summary.coverage.eventsWithoutAmount).toBeGreaterThan(0);
  });
});

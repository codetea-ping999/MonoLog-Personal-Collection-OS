import { MOCK_USER_ID } from "@/lib/mock/mode";

export type MockItem = {
  id: string; user_id: string; name: string;
  kind: "book" | "movie" | "music" | "game" | "other";
  status: "owned" | "wishlist" | "borrowed" | "archived";
  tags: string[]; rating: number | null; note: string; image_path: string | null;
  wish_price_yen: number | null; source_url: string | null; priority: number | null; current_value_yen: number | null;
  created_at: string; updated_at: string;
};
export type MockEvent = {
  id: string; user_id: string; item_id: string;
  type: "purchase" | "sale" | "disposal" | "maintenance" | "use" | "modification" | "note";
  occurred_on: string; title: string; note: string; amount_yen: number | null;
  usage_reading: number | null; next_due_on: string | null; next_due_usage: number | null;
  created_at: string; updated_at: string;
};
export type MockStore = { items: MockItem[]; item_events: MockEvent[]; files: Map<string, string> };

const DAY = 86_400_000;

function ymd(base: Date, offsetDays: number) {
  return new Date(base.getTime() + offsetDays * DAY).toISOString().slice(0, 10);
}

function uuid(n: number) {
  return `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

/** Deterministic sample data, dated relative to `now` so due/overdue states always have examples. */
export function buildSeed(now = new Date()): Pick<MockStore, "items" | "item_events"> {
  const stamp = (offset: number) => `${ymd(now, offset)}T09:00:00.000Z`;
  const item = (n: number, o: Partial<MockItem> & Pick<MockItem, "name" | "kind" | "status">, created: number): MockItem => ({
    id: uuid(n), user_id: MOCK_USER_ID, tags: [], rating: null, note: "", image_path: null,
    wish_price_yen: null, source_url: null, priority: null, current_value_yen: null,
    created_at: stamp(created), updated_at: stamp(created), ...o,
  });
  const items: MockItem[] = [
    item(1, { name: "Fender Stratocaster '62 Reissue", kind: "music", status: "owned", tags: ["ギター", "お気に入り"], rating: 5, note: "メインのギター。弦は月イチで交換。", current_value_yen: 180000 }, -400),
    item(2, { name: "ロードバイク（アルミフレーム）", kind: "other", status: "owned", tags: ["自転車"], rating: 4, note: "週末のライド用。", current_value_yen: 90000 }, -300),
    item(3, { name: "Boss DS-1 ディストーション", kind: "music", status: "archived", tags: ["エフェクター"], rating: 3, note: "買い替えのため売却。" }, -250),
    item(4, { name: "スタンフォードの自由論", kind: "book", status: "owned", tags: ["哲学"], rating: 4 }, -200),
    item(5, { name: "Hades II", kind: "game", status: "owned", tags: ["PC", "アクション"], rating: 5, current_value_yen: 3000 }, -90),
    item(6, { name: "Gibson Les Paul Standard", kind: "music", status: "wishlist", tags: ["ギター"], priority: 1, wish_price_yen: 398000, source_url: "https://example.com/gibson-les-paul", note: "ボーナスが出たら。" }, -45),
    item(7, { name: "Kindle Scribe", kind: "other", status: "wishlist", priority: 2, wish_price_yen: 49980, source_url: "https://example.com/kindle-scribe" }, -30),
    item(8, { name: "Blade Runner 2049 (4K UHD)", kind: "movie", status: "borrowed", tags: ["SF"], rating: 5, note: "友人から借りている。" }, -20),
    item(9, { name: "Gran Turismo 7", kind: "game", status: "owned", tags: ["PS5", "レース"], rating: 4 }, -10),
    item(10, { name: "Kind of Blue (LP)", kind: "music", status: "owned", tags: ["ジャズ", "レコード"], rating: 5, current_value_yen: 6000 }, -5),
  ];

  let n = 100;
  const ev = (itemN: number, o: Partial<MockEvent> & Pick<MockEvent, "type" | "title" | "occurred_on">): MockEvent => ({
    id: uuid((n += 1)), user_id: MOCK_USER_ID, item_id: uuid(itemN), note: "", amount_yen: null,
    usage_reading: null, next_due_on: null, next_due_usage: null,
    created_at: `${o.occurred_on}T10:00:00.000Z`, updated_at: `${o.occurred_on}T10:00:00.000Z`, ...o,
  });
  const item_events: MockEvent[] = [
    ev(1, { type: "purchase", title: "購入", occurred_on: ymd(now, -400), amount_yen: 165000 }),
    ev(1, { type: "maintenance", title: "弦交換・ネック調整", occurred_on: ymd(now, -60), amount_yen: 4400, next_due_on: ymd(now, -5) }),
    ev(1, { type: "modification", title: "ピックアップ交換", occurred_on: ymd(now, -150), amount_yen: 28000 }),
    ev(2, { type: "purchase", title: "購入", occurred_on: ymd(now, -300), amount_yen: 78000, usage_reading: 0 }),
    ev(2, { type: "use", title: "ロングライド", occurred_on: ymd(now, -20), usage_reading: 2480 }),
    ev(2, { type: "maintenance", title: "チェーン交換", occurred_on: ymd(now, -100), amount_yen: 6800, usage_reading: 1500, next_due_usage: 2400 }),
    ev(3, { type: "purchase", title: "購入", occurred_on: ymd(now, -250), amount_yen: 9800 }),
    ev(3, { type: "sale", title: "売却", occurred_on: ymd(now, -40), amount_yen: 5500 }),
    ev(4, { type: "purchase", title: "購入", occurred_on: ymd(now, -200), amount_yen: 1980 }),
    ev(5, { type: "purchase", title: "購入", occurred_on: ymd(now, -90), amount_yen: 2800 }),
    ev(9, { type: "purchase", title: "購入", occurred_on: ymd(now, -10) }),
    ev(10, { type: "purchase", title: "購入", occurred_on: ymd(now, -5), amount_yen: 4200 }),
    ev(10, { type: "maintenance", title: "クリーニング", occurred_on: ymd(now, -2), amount_yen: 800, next_due_on: ymd(now, 9) }),
  ];
  return { items, item_events };
}

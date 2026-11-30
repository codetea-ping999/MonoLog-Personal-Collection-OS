import { MOCK_USER_EMAIL, MOCK_USER_ID } from "@/lib/mock/mode";
import { getMockStore } from "@/lib/mock/store";
import type { MockEvent, MockItem, MockStore } from "@/lib/mock/seed";

/**
 * A small in-memory stand-in for the parts of the Supabase client MonoLog uses
 * (query builder, rpc, storage, auth). It mirrors PostgREST semantics closely enough for the
 * app's own routes to run unchanged; it is not a general Supabase emulator.
 */

type Row = Record<string, unknown>;
type Result = { data: unknown; error: { message: string; code?: string } | null; count?: number | null };
type Filter = (row: Row) => boolean;
type Table = "items" | "item_events";

const TABLES: Table[] = ["items", "item_events"];

function now() {
  return new Date().toISOString();
}

function compare(a: unknown, b: unknown) {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1; // nulls last, like Postgres ASC
  if (b === null || b === undefined) return -1;
  return (a as string | number) < (b as string | number) ? -1 : 1;
}

function ilike(value: unknown, pattern: string) {
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".");
  return typeof value === "string" && new RegExp(`^${escaped}$`, "i").test(value);
}

/** Parses the small subset of PostgREST `or=(…)` syntax the app emits. */
function parseOr(expression: string): Filter {
  const conditions = expression.split(",").map((part) => {
    const [column, ...rest] = part.split(".");
    const operator = rest[0];
    if (operator === "ilike") { const pattern = rest.slice(1).join("."); return (row: Row) => ilike(row[column], pattern); }
    if (operator === "eq") { const value = rest.slice(1).join("."); return (row: Row) => String(row[column]) === value; }
    if (operator === "not" && rest[1] === "is" && rest[2] === "null") return (row: Row) => row[column] !== null && row[column] !== undefined;
    throw new Error(`mock client: unsupported or() condition "${part}"`);
  });
  return (row) => conditions.some((condition) => condition(row));
}

function project(row: Row, columns: string) {
  if (columns.trim() === "*" || columns.trim() === "") return { ...row };
  const picked: Row = {};
  for (const column of columns.split(",").map((c) => c.trim()).filter(Boolean)) picked[column] = row[column];
  return picked;
}

const ITEM_DEFAULTS = { kind: "other", status: "owned", tags: [], rating: null, note: "", image_path: null, wish_price_yen: null, source_url: null, priority: null, current_value_yen: null };
const EVENT_DEFAULTS = { note: "", amount_yen: null, usage_reading: null, next_due_on: null, next_due_usage: null };

class MockQuery implements PromiseLike<Result> {
  private op: "select" | "insert" | "update" | "delete" = "select";
  private filters: Filter[] = [];
  private orderBy: Array<{ column: string; ascending: boolean }> = [];
  private window: { from: number; to: number } | null = null;
  private limitTo: number | null = null;
  private columns = "*";
  private returning = false;
  private wantCount = false;
  private cardinality: "many" | "single" | "maybe" = "many";
  private payload: Row | Row[] | null = null;

  constructor(private store: MockStore, private table: Table) {}

  select(columns = "*", options?: { count?: "exact" }) {
    this.columns = columns;
    if (this.op === "select") this.wantCount = options?.count === "exact"; else this.returning = true;
    return this;
  }
  insert(values: Row | Row[]) { this.op = "insert"; this.payload = values; return this; }
  update(values: Row) { this.op = "update"; this.payload = values; return this; }
  delete() { this.op = "delete"; return this; }
  eq(column: string, value: unknown) { this.filters.push((row) => row[column] === value); return this; }
  neq(column: string, value: unknown) { this.filters.push((row) => row[column] !== value); return this; }
  in(column: string, values: unknown[]) { this.filters.push((row) => values.includes(row[column])); return this; }
  contains(column: string, values: unknown[]) { this.filters.push((row) => Array.isArray(row[column]) && values.every((value) => (row[column] as unknown[]).includes(value))); return this; }
  or(expression: string) { this.filters.push(parseOr(expression)); return this; }
  order(column: string, options?: { ascending?: boolean }) { this.orderBy.push({ column, ascending: options?.ascending ?? true }); return this; }
  range(from: number, to: number) { this.window = { from, to }; return this; }
  limit(count: number) { this.limitTo = count; return this; }
  single() { this.cardinality = "single"; return this; }
  maybeSingle() { this.cardinality = "maybe"; return this; }

  then<A = Result, B = never>(onfulfilled?: ((value: Result) => A | PromiseLike<A>) | null, onrejected?: ((reason: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve().then(() => this.execute()).then(onfulfilled, onrejected);
  }

  private rows() { return this.store[this.table] as unknown as Row[]; }
  private matches() { return this.rows().filter((row) => this.filters.every((filter) => filter(row))); }

  private finish(rows: Row[], count: number | null = null): Result {
    const out = rows.map((row) => project(row, this.columns));
    if (this.cardinality === "many") return { data: out, error: null, count };
    if (out.length === 1) return { data: out[0], error: null, count };
    if (out.length === 0 && this.cardinality === "maybe") return { data: null, error: null, count };
    return { data: null, error: { message: `JSON object requested, ${out.length} rows returned`, code: "PGRST116" }, count };
  }

  private execute(): Result {
    if (this.op === "select") {
      let rows = this.matches();
      const total = rows.length;
      for (const { column, ascending } of [...this.orderBy].reverse()) {
        rows = [...rows].sort((a, b) => (ascending ? 1 : -1) * compare(a[column], b[column]));
      }
      if (this.window) rows = rows.slice(this.window.from, this.window.to + 1);
      if (this.limitTo !== null) rows = rows.slice(0, this.limitTo);
      return this.finish(rows, this.wantCount ? total : null);
    }

    if (this.op === "insert") {
      const inserted: Row[] = [];
      for (const values of Array.isArray(this.payload) ? this.payload : [this.payload as Row]) {
        const error = this.validateInsert(values);
        if (error) return { data: null, error };
        const stamp = now();
        const row = this.table === "items"
          ? { id: crypto.randomUUID(), ...ITEM_DEFAULTS, ...values, created_at: stamp, updated_at: stamp }
          : { id: crypto.randomUUID(), occurred_on: stamp.slice(0, 10), ...EVENT_DEFAULTS, ...values, created_at: stamp, updated_at: stamp };
        this.rows().push(row as Row);
        inserted.push(row as Row);
      }
      return this.returning ? this.finish(inserted) : { data: null, error: null };
    }

    if (this.op === "update") {
      const targets = this.matches();
      for (const row of targets) Object.assign(row, this.payload, { updated_at: now() });
      return this.returning ? this.finish(targets) : { data: null, error: null };
    }

    const targets = this.matches();
    const ids = new Set(targets.map((row) => row.id));
    this.store[this.table] = (this.rows().filter((row) => !ids.has(row.id)) as never);
    if (this.table === "items") this.store.item_events = this.store.item_events.filter((event) => !ids.has(event.item_id));
    return this.returning ? this.finish(targets) : { data: null, error: null };
  }

  /** Enforces the constraints the real schema enforces, so the dummy path rejects what the database would. */
  private validateInsert(values: Row): Result["error"] {
    if (this.table === "items") {
      const name = typeof values.name === "string" ? values.name.trim() : "";
      if (name.length < 1 || name.length > 160) return { message: "violates check constraint items_name_check", code: "23514" };
      return null;
    }
    const owner = (this.store.items as MockItem[]).find((item) => item.id === values.item_id && item.user_id === values.user_id);
    if (!owner) return { message: "violates foreign key constraint item_events_item_owner_fkey", code: "23503" };
    if (values.type !== "maintenance" && (values.next_due_on || values.next_due_usage)) {
      return { message: "violates check constraint item_events_next_due_only_for_maintenance", code: "23514" };
    }
    return null;
  }
}

function createRpc(store: MockStore) {
  return async (name: string, args: Record<string, unknown>): Promise<Result> => {
    if (name !== "record_item_transition") return { data: null, error: { message: `mock client: unknown function ${name}`, code: "42883" } };
    const type = args.p_type as MockEvent["type"];
    const item = (store.items as MockItem[]).find((candidate) => candidate.id === args.p_item_id && candidate.user_id === MOCK_USER_ID);
    const from = type === "purchase" ? ["wishlist"] : type === "sale" || type === "disposal" ? ["owned", "borrowed"] : null;
    if (!from) return { data: null, error: { message: "unsupported transition type", code: "22023" } };
    if (!item || !from.includes(item.status)) return { data: null, error: { message: "item not found or not in a state that allows this transition", code: "P0002" } };
    item.status = type === "purchase" ? "owned" : "archived";
    item.updated_at = now();
    const stamp = now();
    const event: MockEvent = {
      id: crypto.randomUUID(), user_id: MOCK_USER_ID, item_id: item.id, type, occurred_on: String(args.p_occurred_on),
      title: String(args.p_title), note: String(args.p_note ?? ""), amount_yen: (args.p_amount_yen as number | null) ?? null,
      usage_reading: null, next_due_on: null, next_due_usage: null, created_at: stamp, updated_at: stamp,
    };
    store.item_events.push(event);
    return { data: event.id, error: null };
  };
}

function createStorage(store: MockStore) {
  return {
    from: () => ({
      async upload(path: string, file: File) {
        const bytes = Buffer.from(await file.arrayBuffer()).toString("base64");
        store.files.set(path, `data:${file.type};base64,${bytes}`);
        return { data: { path }, error: null };
      },
      async createSignedUrl(path: string) {
        const url = store.files.get(path);
        return url ? { data: { signedUrl: url }, error: null } : { data: null, error: { message: "Object not found" } };
      },
      async remove(paths: string[]) {
        for (const path of paths) store.files.delete(path);
        return { data: paths, error: null };
      },
    }),
  };
}

function createAuth() {
  const ok = async () => ({ data: {}, error: null });
  return {
    getClaims: async () => ({ data: { claims: { sub: MOCK_USER_ID, email: MOCK_USER_EMAIL } }, error: null }),
    signInWithPassword: ok, signUp: ok, signOut: ok, resetPasswordForEmail: ok, updateUser: ok, exchangeCodeForSession: ok,
  };
}

export function createMockClient() {
  const store = getMockStore();
  return {
    from(table: string) {
      if (!TABLES.includes(table as Table)) throw new Error(`mock client: unknown table ${table}`);
      return new MockQuery(store, table as Table);
    },
    rpc: createRpc(store),
    storage: createStorage(store),
    auth: createAuth(),
  };
}

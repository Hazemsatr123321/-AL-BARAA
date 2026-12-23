// Shared types for the local-first office registers (incoming/outgoing, clients, expenses, inventory, properties, trips ...).
export type Lang = "ar" | "en";
export type L = { ar: string; en: string };
export type FieldType = "text" | "longtext" | "number" | "money" | "date" | "time" | "select" | "phone" | "image";
export type Opt = { v: string; label: L };
export type Field = {
  key: string; label: L; type: FieldType;
  options?: Opt[];           // for select
  list?: boolean;            // show as a column in the table
  req?: boolean;
  suggest?: boolean;         // text field that suggests values already used (e.g. folders, cities)
  def?: string | (() => string);
};
export type Computed = { key: string; label: L; type: "number" | "money" | "text"; fn: (r: Rec) => number | string; list?: boolean };
export type Rec = Record<string, string> & { id: string; _t: string };   // _t = creation time (ms) as text
export type Cfg = {
  slug: string;
  store: string;             // registers with the same store share their data (e.g. orders / completed / in-progress)
  fields: Field[];
  computed?: Computed[];
  filter?: string;           // select field offered as a filter
  presetFilter?: string;     // preselected filter value
  dateKey?: string;          // date field used for range filter, sorting and reports
  sumKeys?: string[];        // money/number fields totalled in the summary and the report
  numberKey?: string; numberPrefix?: string;  // auto-numbered field
  alert?: (r: Rec, lang: Lang) => string | null;   // e.g. low stock, overdue
  card?: (r: Rec, lang: Lang, money: (n: number) => string) => string;  // printable single-record page (HTML)
  cardLabel?: L;
  catalog?: { title: L };    // adds a "catalog PDF" action (needs an image field named `image`)
  pdfTitle: L;
  wide?: boolean;            // landscape PDF
};

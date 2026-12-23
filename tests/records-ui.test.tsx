import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup, within } from "@testing-library/react";
import RecordsTool from "@/tools/_iq-office/RecordsTool";
import { SellingPrice, TripCost, PriceLabels, OfficeReports, FileOrganizer } from "@/tools/_iq-office/CustomTools";
import { CONFIGS } from "@/tools/_iq-office/configs";
import { loadRows, saveRows } from "@/tools/_iq-office/store";

beforeEach(() => { localStorage.clear(); document.documentElement.lang = "ar"; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const inputFor = (label: string) => { for (const el of screen.getAllByText(label)) { let n: HTMLElement | null = el; for (let i = 0; i < 3 && n; i++, n = n.parentElement) { const f = n.querySelector("input,textarea,select"); if (f) return f as HTMLInputElement; } } throw new Error("no field " + label); };
const props = { t: {}, c: {} };

describe("RecordsTool (orders register)", () => {
  it("adds a record, shows it, totals it and saves it in this browser only", () => {
    render(<RecordsTool {...props} cfg={CONFIGS["orders-tracker"]} />);
    expect(screen.getByText(/لا توجد سجلات بعد/)).toBeTruthy();
    fireEvent.click(screen.getByText("+ إضافة"));
    fireEvent.change(inputFor("العميل *"), { target: { value: "علي حسن" } });
    fireEvent.change(inputFor("المبلغ الكلي"), { target: { value: "250,000" } });
    fireEvent.change(inputFor("المدفوع"), { target: { value: "100000" } });
    fireEvent.click(screen.getByText("حفظ"));
    expect(screen.getAllByText("علي حسن").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/250,000 د\.ع/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/150,000 د\.ع/).length).toBeGreaterThan(0);       // remaining = 250,000 - 100,000
    const saved = loadRows("orders"); expect(saved).toHaveLength(1); expect(saved[0]).toMatchObject({ client: "علي حسن", number: "O-0001", total: "250,000" });
  });
  it("auto-numbers the next record", () => {
    saveRows("orders", [{ id: "1", _t: "1", number: "O-0007", client: "سارة", status: "new" }]);
    render(<RecordsTool {...props} cfg={CONFIGS["orders-tracker"]} />);
    fireEvent.click(screen.getByText("+ إضافة"));
    expect(inputFor("رقم الطلب").value).toBe("O-0008");
  });
  it("requires the mandatory field", () => {
    render(<RecordsTool {...props} cfg={CONFIGS["orders-tracker"]} />);
    fireEvent.click(screen.getByText("+ إضافة")); fireEvent.click(screen.getByText("حفظ"));
    expect(screen.getByText(/حقل مطلوب/)).toBeTruthy(); expect(loadRows("orders")).toHaveLength(0);
  });
  it("edits and deletes with confirmation", () => {
    saveRows("orders", [{ id: "1", _t: "1", number: "O-0001", client: "كريم", status: "new", total: "1000" }]);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<RecordsTool {...props} cfg={CONFIGS["orders-tracker"]} />);
    fireEvent.click(screen.getByText("تعديل")); fireEvent.change(inputFor("العميل *"), { target: { value: "كريم الأمين" } }); fireEvent.click(screen.getByText("حفظ"));
    expect(loadRows("orders")[0].client).toBe("كريم الأمين");
    fireEvent.click(screen.getByText("حذف")); expect(loadRows("orders")).toHaveLength(0);
  });
  it("search and the preset status filter of the completed-work register", () => {
    saveRows("orders", [{ id: "1", _t: "1", client: "منجز", status: "delivered" }, { id: "2", _t: "2", client: "جاري", status: "inprogress" }]);
    const { container } = render(<RecordsTool {...props} cfg={CONFIGS["work-completed"]} />);
    expect(container.textContent).toContain("منجز"); expect(container.textContent).not.toContain("جاري");
    fireEvent.change(screen.getByLabelText("الحالة"), { target: { value: "" } });
    expect(container.textContent).toContain("جاري");
    fireEvent.change(screen.getByLabelText("بحث…"), { target: { value: "منجز" } });
    expect(container.textContent).not.toContain("جاري");
  });
  it("shows the low-stock alert from the inventory register", () => {
    saveRows("inventory", [{ id: "1", _t: "1", name: "ورق A4", opening: "10", in: "0", out: "9", min: "5" }]);
    render(<RecordsTool {...props} cfg={CONFIGS["inventory-list"]} />);
    expect(screen.getByText(/المخزون منخفض: ورق A4/)).toBeTruthy();
  });
  it("tells the user where the data lives", () => {
    render(<RecordsTool {...props} cfg={CONFIGS["clients-register"]} />);
    expect(screen.getByText(/داخل متصفحك على هذا الجهاز فقط/)).toBeTruthy();
  });
  it("two registers sharing a store see the same records", () => {
    saveRows("orders", [{ id: "1", _t: "1", client: "مشترك", status: "inprogress" }]);
    const { container } = render(<RecordsTool {...props} cfg={CONFIGS["work-in-progress"]} />);
    expect(container.textContent).toContain("مشترك");
  });
  it("English UI when the page language is English", () => {
    document.documentElement.lang = "en";
    render(<RecordsTool {...props} cfg={CONFIGS["orders-tracker"]} />);
    expect(screen.getByText("+ Add")).toBeTruthy();
  });
  it("every register renders without errors and offers add + export", () => {
    for (const slug of Object.keys(CONFIGS)) { const { unmount } = render(<RecordsTool {...props} cfg={CONFIGS[slug]} />); expect(screen.getByText("+ إضافة")).toBeTruthy(); expect(screen.getByText("تصدير CSV")).toBeTruthy(); unmount(); }
  });
});

describe("custom tools", () => {
  it("selling price calculator rounds up to the chosen dinar step", () => {
    render(<SellingPrice {...props} />);
    fireEvent.change(inputFor("سعر الكلفة"), { target: { value: "7000" } });
    expect(screen.getAllByText(/10,000 د\.ع/).length).toBeGreaterThan(0);        // 30% margin: 7000 / 0.7 = 10,000
  });
  it("trip cost needs the exchange rate for dollar lines and does not assume one", () => {
    render(<TripCost {...props} />);
    fireEvent.change(screen.getAllByPlaceholderText("السعر")[0], { target: { value: "300" } });
    expect(screen.getByText(/أدخل سعر الصرف/)).toBeTruthy();
    fireEvent.change(inputFor("سعر صرف الدولار (دينار لكل 1$) — أدخله بنفسك"), { target: { value: "1500" } });
    expect(screen.queryByText(/أدخل سعر الصرف/)).toBeNull();
  });
  it("price labels build one label per line and copy", () => {
    const { container } = render(<PriceLabels {...props} />);
    fireEvent.change(container.querySelector("textarea")!, { target: { value: "ورق A4 | 6500 | A4-500\nقلم | 250" } });
    expect(container.textContent).toContain("2 ملصق"); expect(container.textContent).toContain("6,500 د.ع");
  });
  it("office report reads the local registers", () => {
    const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" });
    saveRows("income", [{ id: "1", _t: "1", date: day, amount: "500000" }]); saveRows("expenses", [{ id: "2", _t: "2", date: day, amount: "120000", category: "إيجار" }]);
    const { container } = render(<OfficeReports {...props} />);
    expect(container.textContent).toContain("380,000 د.ع");
  });
  it("file organizer renders and explains that nothing is uploaded", () => {
    render(<FileOrganizer {...props} />);
    expect(screen.getByText(/ولا تُرفع إلى أي خادم/)).toBeTruthy();
  });
});
void within;

import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import ArabicEditor from "@/tools/_iq-docs/ArabicEditor";
import { TEMPLATES } from "@/tools/_iq-docs/templates";

beforeEach(() => { localStorage.clear(); });
afterEach(cleanup);
const inputFor = (label: string) => { for (const el of screen.getAllByText(label)) { let n: HTMLElement | null = el; for (let i = 0; i < 2 && n; i++, n = n.parentElement) { const f = n.querySelector("input,textarea"); if (f && n.tagName !== "BODY") return f as HTMLInputElement; } } throw new Error("no input for " + label); };
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 700)); });

describe("Arabic document editor UI", () => {
  it("template gallery lists all 20 templates plus a blank document, grouped", () => {
    render(<ArabicEditor t={{}} c={{}} mode="templates" />);
    for (const t of TEMPLATES) expect(screen.getByText(t.title)).toBeTruthy();
    expect(screen.getByText("مستند فارغ")).toBeTruthy();
    fireEvent.click(screen.getByText("طلبات"));
    expect(screen.queryByText("محضر اجتماع")).toBeNull();
    expect(screen.getByText("طلب إجازة")).toBeTruthy();
  });

  it("template -> form -> editable document with the typed values, letterhead and page options", async () => {
    const { container } = render(<ArabicEditor t={{}} c={{}} mode="templates" />);
    fireEvent.click(screen.getByText("طلب إجازة"));
    fireEvent.change(inputFor("اسم الموظف"), { target: { value: "علي حسن" } });
    fireEvent.click(screen.getByText("إنشاء المستند"));
    const body = container.querySelector(".iqdoc") as HTMLElement;
    expect(body.getAttribute("dir")).toBe("rtl");
    expect(body.innerHTML).toContain("علي حسن");
    expect(body.innerHTML).toContain("طلب إجازة");
    // letterhead preview follows the form
    fireEvent.change(inputFor("اسم الجهة"), { target: { value: "مكتب الرافدين" } });
    expect(container.textContent).toContain("مكتب الرافدين");
    await flush();
    const saved = JSON.parse(localStorage.getItem("albaraa:arabic-doc:v1")!);
    expect(saved.letterhead.org).toBe("مكتب الرافدين");
    expect(saved.html).toContain("علي حسن");
  });

  it("the English CV template switches the document to left-to-right", () => {
    const { container } = render(<ArabicEditor t={{}} c={{}} mode="templates" />);
    fireEvent.click(screen.getByText("سيرة ذاتية (إنجليزي)"));
    fireEvent.click(screen.getByText("إنشاء المستند"));
    expect((container.querySelector(".iqdoc") as HTMLElement).getAttribute("dir")).toBe("ltr");
  });

  it("restores a saved draft (and strips scripts/handlers from it)", () => {
    localStorage.setItem("albaraa:arabic-doc:v1", JSON.stringify({ v: 1, paper: "a3", landscape: false, margin: 20, font: "", size: 13, lineHeight: 1.6, dir: "rtl", accent: "#ea580c", letterhead: { enabled: true, org: "جهتي", sub: "", line: "", logo: "", ref: "", date: "", everyPage: false }, footerText: "", pageNumbers: true, html: '<p onclick="alert(1)">نص محفوظ</p><script>alert(2)</script>' }));
    const { container } = render(<ArabicEditor t={{}} c={{}} mode="editor" />);
    const body = container.querySelector(".iqdoc") as HTMLElement;
    expect(body.innerHTML).toContain("نص محفوظ");
    expect(body.innerHTML).not.toMatch(/script|onclick/);
    expect(screen.getByText("تمت استعادة آخر مسودة محفوظة في هذا المتصفح.")).toBeTruthy();
  });

  it("deleting the saved draft clears local storage", () => {
    localStorage.setItem("albaraa:arabic-doc:v1", "{}");
    render(<ArabicEditor t={{}} c={{}} mode="editor" />);
    fireEvent.click(screen.getByText("حذف المسودة المحفوظة"));
    expect(localStorage.getItem("albaraa:arabic-doc:v1")).toBeNull();
  });

  it("exposes PDF, preview and print actions", () => {
    render(<ArabicEditor t={{}} c={{}} mode="editor" />);
    for (const l of ["تنزيل PDF", "معاينة PDF", "طباعة"]) expect(screen.getAllByText(l).length).toBeGreaterThan(0);
  });
});

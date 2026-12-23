import AdminApp from "@/components/admin/AdminApp";

export const metadata = { title: "لوحة التحكم | AL-BARAA", robots: { index: false, follow: false } };

/** /admin: a client-only app. All access control is enforced by Supabase Auth + Row Level Security (supabase/schema.sql), never by hiding this page. */
export default function AdminPage() {
  return <AdminApp />;
}

"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import LoadingScreen from "../../components/LoadingScreen";

const ADMIN_IDS = [
  "ca1c258d-a315-455b-9c77-a4e85b484e34",
  "af7adb6e-c6a3-4a8b-ab20-c2d68d43ecbe",
];

type Suggestion = {
  id: string;
  kick_username: string;
  suggestion: string;
  status: string;
  moderation_reason: string | null;
  created_at: string;
  is_featured: boolean;
};

export default function AdminPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<any>(null);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [activeSection, setActiveSection] = useState<"pending" | "reviewed" | "featured" | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  async function loadSuggestions() {
    setLoading(true);
    const { data, error } = await supabase
      .from("suggestions")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage("تعذر تحميل الاقتراحات: " + error.message);
    } else {
      setItems(data || []);
      setMessage("");
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const currentUser = data.session?.user;

      if (ADMIN_IDS.includes(currentUser?.id ?? "")) {
        setUser(currentUser);
        loadSuggestions();
      } else {
        setLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        const currentUser = session?.user;

        if (ADMIN_IDS.includes(currentUser?.id ?? "")) {
          setUser(currentUser);
          loadSuggestions();
        } else {
          setUser(null);
          setItems([]);
        }
      }
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setMessage("فشل تسجيل الدخول. تأكد من البريد وكلمة المرور.");
    } else if (!ADMIN_IDS.includes(data.user?.id ?? "")) {
      await supabase.auth.signOut();
      setMessage("هذا الحساب غير مصرح له بدخول لوحة الإدارة.");
    } else {
      setUser(data.user);
      await loadSuggestions();
    }

    setBusy(false);
  }

  async function changeStatus(id: string, status: string) {
    setBusy(true);
    setMessage("");

    const { error } = await supabase
      .from("suggestions")
      .update({ status })
      .eq("id", id);

    if (error) {
      setMessage("تعذر تحديث الاقتراح: " + error.message);
    } else {
      await loadSuggestions();
    }

    setBusy(false);
  }

  async function deleteSuggestion(id: string) {
    setBusy(true);
    const { error } = await supabase
      .from("suggestions")
      .delete()
      .eq("id", id);

    if (error) {
      setMessage("تعذر حذف الاقتراح: " + error.message);
    } else {
      await loadSuggestions();
    }

    setBusy(false);
  }

  async function logout() {
    await supabase.auth.signOut();
    setUser(null);
    setItems([]);
  }

  if (loading && !user) {
    return <main className="admin-page"><p>جاري التحميل...</p></main>;
  }

  if (!user) {
    return (
      <main className="admin-page">
        <section className="admin-login">
          <div className="admin-logo">A</div>
          <span className="admin-kicker">ABSII COMMUNITY</span>
          <h1>لوحة الإدارة</h1>
          <p>سجّل الدخول بحساب المدير للمتابعة.</p>

          <form onSubmit={login}>
            <label htmlFor="admin-email">البريد الإلكتروني</label>
            <input
              id="admin-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              required
            />

            <label htmlFor="admin-password">كلمة المرور</label>
            <input
              id="admin-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="كلمة المرور"
              required
            />

            {message && <p className="admin-error">{message}</p>}

            <button disabled={busy}>
              {busy ? "جاري الدخول..." : "تسجيل الدخول"}
            </button>
          </form>
          <a href="/" className="admin-back">العودة للموقع</a>
        </section>
      </main>
    );
  }

  const pendingItems = items.filter(
    (item) =>
      !item.is_featured &&
      (item.status === "pending" || item.status === "review")
  );

  const reviewedItems = items.filter(
    (item) =>
      !item.is_featured &&
      (item.status === "approved" || item.status === "rejected")
  );

  const featuredItems = items.filter((item) => item.is_featured);

  const visibleItems =
    activeSection === "pending" ? pendingItems :
    activeSection === "reviewed" ? reviewedItems :
    featuredItems;

  async function toggleFeatured(id: string, current: boolean) {
    setBusy(true);
    setMessage("");

    const { error } = await supabase
      .from("suggestions")
      .update({ is_featured: !current })
      .eq("id", id);

    if (error) {
      setMessage("تعذر تغيير التمييز: " + error.message);
    } else {
      await loadSuggestions();
    }

    setBusy(false);
  }

  function renderItems(list: Suggestion[], reviewed = false) {
    if (list.length === 0) {
      return <div className="admin-empty">ما في اقتراحات بهذا القسم حالياً.</div>;
    }

    return (
      <div className="admin-list">
        {list.map((item) => (
          <article className="admin-item" key={item.id}>
            <div className="admin-item-top">
              <strong dir="ltr">@{item.kick_username}</strong>
              <span className={"admin-status " + item.status}>
                {item.status === "pending" ? "بانتظار المراجعة" :
                 item.status === "approved" ? "مقبول" :
                 item.status === "review" ? "تحتاج مراجعة" : "مرفوض"}
              </span>
            </div>

            <p className="admin-suggestion">{item.suggestion}</p>

            {item.moderation_reason && (
              <p className="admin-error">⚠️ سبب المراجعة: {item.moderation_reason}</p>
            )}

            <time>{new Date(item.created_at).toLocaleString("ar-JO")}</time>

            <div className="admin-actions">
              {!reviewed && (
                <>
                  <button disabled={busy} onClick={() => changeStatus(item.id, "approved")}>
                    قبول
                  </button>
                  <button disabled={busy} onClick={() => changeStatus(item.id, "rejected")}>
                    رفض
                  </button>
                </>
              )}
              <button
                disabled={busy}
                className="feature-button"
                onClick={() => toggleFeatured(item.id, item.is_featured)}
              >
                {item.is_featured ? "إلغاء التمييز ★" : "تمييز ☆"}
              </button>
              <button
                disabled={busy}
                className="delete"
                onClick={() => setDeleteTarget(item.id)}
              >
                حذف
              </button>
            </div>
          </article>
        ))}
      </div>
    );
  }

  if (user && loading) return <LoadingScreen message="جاري تحميل لوحة الإدارة..." />;

  return (
    <main className="admin-page">
      <header className="admin-topbar">
        <a href="/" className="admin-brand">ABSII<span>.</span></a>
        <button className="admin-logout" onClick={logout}>تسجيل الخروج</button>
      </header>

      <section className="admin-content">
        <div className="admin-heading">
          <span className="admin-kicker">COMMUNITY CONTROL CENTER</span>
          <h1>{activeSection === "pending" ? "تحت المراجعة" : activeSection === "reviewed" ? "تمت مراجعته" : activeSection === "featured" ? "الاقتراحات المميزة" : "إدارة الاقتراحات"}</h1>
          <p>
            {activeSection
              ? "تابع اقتراحات المجتمع وتحكّم فيها."
              : "اختر القسم الذي تريد إدارته."}
          </p>
        </div>

        {message && <p className="admin-error">{message}</p>}

        {deleteTarget && (
          <div className="delete-overlay" onClick={() => !busy && setDeleteTarget(null)}>
            <section
              className="delete-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="delete-icon">!</div>
              <span className="delete-kicker">ABSII SECURITY</span>
              <h2 id="delete-title">تأكيد الحذف</h2>
              <p>متأكد إنك بدك تحذف هذا الاقتراح؟</p>
              <small>هذا الإجراء نهائي، ولن تتمكن من استعادة الاقتراح بعد حذفه.</small>
              <div className="delete-modal-actions">
                <button
                  className="delete-cancel"
                  disabled={busy}
                  onClick={() => setDeleteTarget(null)}
                >
                  إلغاء
                </button>
                <button
                  className="delete-confirm"
                  disabled={busy}
                  onClick={async () => {
                    const id = deleteTarget;
                    if (!id) return;
                    setDeleteTarget(null);
                    await deleteSuggestion(id);
                  }}
                >
                  {busy ? "جاري الحذف..." : "نعم، احذف الاقتراح"}
                </button>
              </div>
            </section>
          </div>
        )}

        {!activeSection ? (
          <div className="admin-sections">
            <button className="admin-section-card" onClick={() => setActiveSection("pending")}>
              <span className="admin-card-icon">◷</span>
              <span className="admin-card-label">القسم الأول</span>
              <strong>تحت المراجعة</strong>
              <span className="admin-card-count">{pendingItems.length} اقتراح</span>
              <span className="admin-card-arrow">←</span>
            </button>

            <button className="admin-section-card reviewed-card" onClick={() => setActiveSection("reviewed")}>
              <span className="admin-card-icon">✓</span>
              <span className="admin-card-label">القسم الثاني</span>
              <strong>تمت مراجعته</strong>
              <span className="admin-card-count">{reviewedItems.length} اقتراح</span>
              <span className="admin-card-arrow">←</span>
            </button>

            <button className="admin-section-card featured-card" onClick={() => setActiveSection("featured")}>
              <span className="admin-card-icon">★</span>
              <span className="admin-card-label">القسم الثالث</span>
              <strong>الاقتراحات المميزة</strong>
              <span className="admin-card-count">{featuredItems.length} اقتراح</span>
              <span className="admin-card-arrow">←</span>
            </button>
          </div>
        ) : (
          <>
            <div className="admin-list-heading">
              <button
                className="admin-refresh"
                onClick={() => setActiveSection(null)}
              >
                → رجوع للأقسام
              </button>
              <button className="admin-refresh" onClick={loadSuggestions}>
                تحديث القائمة ↻
              </button>
            </div>

            {loading ? (
              <p>جاري تحميل الاقتراحات...</p>
            ) : (
              renderItems(visibleItems, activeSection === "reviewed")
            )}
          </>
        )}
      </section>
    </main>
  );
}

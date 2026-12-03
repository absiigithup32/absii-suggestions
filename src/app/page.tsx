"use client";

import { useEffect, useState } from "react";
import LoadingScreen from "../components/LoadingScreen";

export default function Home() {
  const [username, setUsername] = useState("");
  const [suggestion, setSuggestion] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pageLoading, setPageLoading] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setPageLoading(false), 1800);
    return () => window.clearTimeout(timer);
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;

    const cleanUsername = username.trim().replace(/^@/, "");
    const cleanSuggestion = suggestion.trim();

    if (!cleanUsername || cleanUsername.length > 30) {
      setError("تأكد من اسم حساب Kick، الحد الأقصى 30 حرف.");
      return;
    }

    if (cleanSuggestion.length < 5 || cleanSuggestion.length > 1000) {
      setError("الاقتراح لازم يكون بين 5 و1000 حرف.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: cleanUsername,
          suggestion: cleanSuggestion,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || "ما قدرنا نرسل اقتراحك.");
        return;
      }

      setSent(true);
    } catch {
      setError("تعذر الاتصال بالسيرفر. حاول مرة ثانية.");
    } finally {
      setLoading(false);
    }
  }

  if (pageLoading) return <LoadingScreen />;

  return (
    <main className="site">
      <header className="topbar">
        <a href="https://kick.com/absi" className="brand" target="_blank" rel="noreferrer">
          <span className="brand-mark">
            <img
              src="https://files.kick.com/images/user/27894320/profile_image/conversion/9220a82c-b079-4970-ab0e-9818108e2a5f-fullsize.webp"
              alt="عبسي"
            />
          </span>
          <span>ABSII<span className="brand-dot">.</span></span>
        </a>

        <div className="top-center">
          <span className="live-dot" />
          COMMUNITY SUGGESTIONS
        </div>

        <a className="channel-link" href="https://kick.com/absi" target="_blank" rel="noreferrer">
          قناة عبسي <span>↗</span>
        </a>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="eyebrow-line" />
            مساحة مجتمع عبسي
          </div>

          <h1>
            عندك فكرة؟
            <br />
            <span>خلّينا نسمعها.</span>
          </h1>

          <p className="intro">
            عندك اقتراح للبث أو فكرة لمحتوى جديد؟
            <br />
            اكتبها هون، وخلي صوتك يوصل.
          </p>

          <div className="hero-bottom">
            <div className="hero-number">01 <span>/ 01</span></div>
            <div className="hero-note">YOUR IDEA. YOUR COMMUNITY.</div>
          </div>
        </div>

        <div className="form-wrap">
          <div className="form-heading">
            <div>
              <span className="form-kicker">SUBMIT AN IDEA</span>
              <h2>أرسل اقتراحك</h2>
            </div>
            <span className="form-icon">↗</span>
          </div>

          {sent ? (
            <div className="success-state">
              <span className="success-icon">✓</span>
              <h3>وصلنا اقتراحك!</h3>
              <p>تم حفظ اقتراحك بنجاح. شكراً لمشاركتك!</p>
              <button className="reset-button" onClick={() => {
                setSent(false);
                setUsername("");
                setSuggestion("");
                setError("");
              }}>
                إرسال اقتراح آخر
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <label htmlFor="kickname">اسم حسابك على Kick</label>
              <div className="input-shell">
                <span className="input-prefix">@</span>
                <input
                  id="kickname"
                  type="text"
                  placeholder="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  maxLength={30}
                  required
                />
              </div>

              <label htmlFor="idea">شو اقتراحك؟</label>
              <textarea
                id="idea"
                placeholder="احكيلنا فكرتك بالتفصيل..."
                value={suggestion}
                onChange={(e) => setSuggestion(e.target.value)}
                maxLength={1000}
                required
              />

              <div className="form-footer">
                <span>{suggestion.length}/1000</span>
                <span>خلي فكرتك واضحة ومباشرة</span>
              </div>

              {error && <p role="alert" style={{ color: "#ff7777", margin: "12px 0" }}>{error}</p>}

              <button className="submit-button" type="submit" disabled={loading}>
                <span>{loading ? "جاري الإرسال..." : "إرسال الاقتراح"}</span>
                <span className="button-arrow">↗</span>
              </button>
            </form>
          )}

          <div className="privacy-note">
            <span>✳</span>
            شارك فكرتك باحترام، وخليها إضافة للمجتمع.
          </div>
        </div>
      </section>

      <footer className="footer">
        <span>ABSII COMMUNITY <span className="footer-dot">●</span> 2026</span>
        <span>MADE FOR THE COMMUNITY.</span>
      </footer>
    </main>
  );
}

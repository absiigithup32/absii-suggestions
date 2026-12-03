import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);



const submissionLimits = new Map<
  string,
  { count: number; resetAt: number }
>();

function checkSubmissionLimit(username: string, request: Request) {
  const now = Date.now();
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  const key = `${username.toLowerCase()}|${ip}`;

  for (const [storedKey, value] of submissionLimits) {
    if (value.resetAt <= now) submissionLimits.delete(storedKey);
  }

  const current = submissionLimits.get(key);

  if (!current || current.resetAt <= now) {
    submissionLimits.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }

  if (current.count >= 3) return false;

  current.count += 1;
  return true;
}

function analyzeMessage(message: string) {
  const normalize = (value: string) =>
    value.toLowerCase()
      .replace(/[\u064B-\u065F\u0670ـ]/g, "")
      .replace(/[إأآ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/sh/g, "ش")
      .replace(/kh/g, "خ")
      .replace(/gh/g, "غ")
      .replace(/th/g, "ث")
      .replace(/dh/g, "ذ")
      .replace(/3/g, "ع")
      .replace(/7/g, "ح")
      .replace(/5/g, "خ")
      .replace(/6/g, "ط")
      .replace(/8/g, "ق")
      .replace(/9/g, "ص")
      .replace(/2/g, "ء")
      .replace(/a/g, "ا")
      .replace(/b/g, "ب")
      .replace(/t/g, "ت")
      .replace(/j/g, "ج")
      .replace(/d/g, "د")
      .replace(/r/g, "ر")
      .replace(/z/g, "ز")
      .replace(/s/g, "س")
      .replace(/f/g, "ف")
      .replace(/q/g, "ق")
      .replace(/k/g, "ك")
      .replace(/l/g, "ل")
      .replace(/m/g, "م")
      .replace(/n/g, "ن")
      .replace(/h/g, "ه")
      .replace(/w/g, "و")
      .replace(/y/g, "ي")
      .replace(/e/g, "ي")
      .replace(/[^ء-ي\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const text = normalize(message);
  const words = text.split(/\s+/).filter(Boolean);
  const wordSet = new Set(words);

  // عبارات إساءة مباشرة وواضحة
  const clearAbuse = [
    "يا حمار",
    "يا غبي",
    "يا كلب",
    "يا حقير",
    "يا تافه",
    "انقلع",
    "يلعن شكلك",
    "you are an idiot",
    "you are stupid",
    "shut up idiot",
  ];

  if (clearAbuse.some((phrase) => text.includes(normalize(phrase)))) {
    return {
      blocked: "الرسالة تحتوي على إساءة مباشرة.",
      review: null,
    };
  }

  // كلمات قد تكون إساءة أو قد تأتي في سياق عادي
  const possibleAbuse = [
    "حمار", "غبي", "كلب", "حقير", "تافه",
    "وسخ", "قذر", "فاشل", "معفن", "سخيف",
    "idiot", "stupid", "moron", "loser", "trash", "dumb",
  ];

  const normalizedPossibleAbuse = possibleAbuse.map(normalize);

  if (normalizedPossibleAbuse.some((word) => wordSet.has(word))) {
    return {
      blocked: null,
      review: "قد تحتوي الرسالة على إساءة وتحتاج مراجعة المدير.",
    };
  }

  const links = message.match(/https?:\/\/|www\./gi) || [];

  const spamPhrases = [
    "اشتركوا بقناتي",
    "تابعوني على",
    "اضغط على الرابط",
    "اربح مجانا",
    "اربح الان",
  ];

  if (spamPhrases.some((phrase) => text.includes(normalize(phrase)))) {
    return {
      blocked: null,
      review: "رسالة ترويجية محتملة وتحتاج مراجعة المدير.",
    };
  }

  if (links.length > 0) {
    return {
      blocked: null,
      review: "تحتوي الرسالة على رابط وتحتاج مراجعة المدير.",
    };
  }

  if (/(.)\1{9,}/u.test(text)) {
    return {
      blocked: null,
      review: "تحتوي الرسالة على تكرار غير معتاد.",
    };
  }

  if (words.length >= 8) {
    const uniqueWords = new Set(words);
    if (uniqueWords.size / words.length < 0.35) {
      return {
        blocked: null,
        review: "قد تكون الرسالة مكررة وتحتاج مراجعة المدير.",
      };
    }
  }

  return {
    blocked: null,
    review: null,
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const username = String(body.username || "").trim().replace(/^@/, "");
    const suggestion = String(body.suggestion || "").trim();

    if (!username || username.length > 30) {
      return NextResponse.json(
        { error: "تأكد من اسم حساب Kick." },
        { status: 400 }
      );
    }

    if (suggestion.length < 5 || suggestion.length > 1000) {
      return NextResponse.json(
        { error: "الاقتراح لازم يكون بين 5 و1000 حرف." },
        { status: 400 }
      );
    }

    if (!checkSubmissionLimit(username, request)) {
      return NextResponse.json(
        { error: "أرسلت اقتراحات كثيرة بسرعة. انتظر دقيقة وحاول مرة ثانية." },
        { status: 429 }
      );
    }

    const result = analyzeMessage(suggestion);

    if (result.blocked) {
      return NextResponse.json(
        { error: result.blocked },
        { status: 400 }
      );
    }

    const { data: submitted, error } = await supabase.rpc(
      "submit_suggestion",
      {
        p_username: username,
        p_suggestion: suggestion,
        p_status: result.review ? "review" : "pending",
        p_reason: result.review,
      }
    );

    if (error) {
      console.error(error);
      return NextResponse.json(
        { error: "تعذر حفظ الاقتراح حالياً." },
        { status: 500 }
      );
    }

    if (submitted === false) {
      return NextResponse.json(
        { error: "أرسلت هذا الاقتراح من قبل خلال آخر 24 ساعة." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      review: Boolean(result.review),
    });
  } catch {
    return NextResponse.json(
      { error: "حدث خطأ أثناء معالجة الرسالة." },
      { status: 500 }
    );
  }
}

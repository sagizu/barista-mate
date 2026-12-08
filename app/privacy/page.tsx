import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'מדיניות פרטיות | Barista Mate',
  description: 'מדיניות הפרטיות וניהול הנתונים של אפליקציית Barista Mate.',
  alternates: {
    canonical: '/privacy',
  },
};

export default function PrivacyPolicy() {
  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#2a1d18] via-[#1a110e] to-[#0f0a08] text-[#EAE0D5] flex flex-col items-center justify-center p-4"
    >
      <div className="max-w-3xl w-full mx-auto bg-[#1F1712] border border-[#3E2C22] rounded-xl shadow-lg p-8 md:p-12">
        <h1 className="text-3xl md:text-4xl font-bold text-center text-[#E6D2B5] mb-6">
          מדיניות פרטיות - Barista Mate
        </h1>
        <div className="space-y-6 text-base md:text-lg leading-relaxed text-[#EAE0D5]/90">
          <p>
            אנו ב-Barista Mate מעריכים את פרטיותך ומחויבים להגן עליה. מדיניות זו מתארת איזה מידע אנו אוספים וכיצד אנו משתמשים בו.
          </p>

          <section>
            <h2 className="text-2xl font-semibold mb-2 text-[#C67C4E]">איסוף מידע</h2>
            <ul className="list-disc list-inside space-y-2">
              <li>
                <strong>פרטי חשבון:</strong> בעת התחברות באמצעות Google, אנו שומרים את כתובת הדוא&quot;ל והשם שלך. מידע זה משמש אך ורק לסנכרון הנתונים שלך בין מכשירים שונים.
              </li>
              <li>
                <strong>נתוני שימוש:</strong> אנו שומרים את המידע שאתה מזין באפליקציה, כגון פולי קפה, כיולי טחינה ויומן תחזוקה. נתונים אלה נשמרים באופן מאובטח ב-Firebase Firestore ומשויכים לחשבונך בלבד.
              </li>
              <li>
                <strong>מצב אורח:</strong> אם תבחר &quot;המשך כאורח&quot;, הנתונים נשמרים בחשבון ענן זמני ב-Firebase Firestore כדי לאפשר שימוש מיידי ושדרוג חלק לחשבון Google. עם ביצוע התנתקות כאורח, כל הנתונים והחשבון הזמני נמחקים לצמיתות.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-2 text-[#C67C4E]">שימוש במידע ומחיקת חשבון</h2>
            <p>
              המידע הנאסף משמש אך ורק לתפעול האפליקציה ולשיפור חוויית המשתמש שלך. אנו לא חולקים את המידע האישי שלך עם צדדים שלישיים, ולא משתמשים בו למטרות פרסום.
            </p>
            <p className="mt-2">
              ניתן למחוק את חשבונך ואת כל הנתונים המשויכים אליו לצמיתות בכל עת מתוך תפריט הגדרות החשבון באפליקציה. ליצירת קשר או דיווח על תקלות, ניתן להשתמש בטופס הפידבק המובנה.
            </p>
          </section>

          <div className="text-center mt-10">
            <Link href="/" className="text-[#C67C4E] hover:underline text-lg font-medium">
              חזרה לעמוד הבית
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

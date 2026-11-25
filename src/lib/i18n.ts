export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];
export const isLocale = (v: string): v is Locale => v === "ar" || v === "en";
export const dirOf = (l: Locale) => (l === "ar" ? "rtl" : "ltr");

const ar = {
  app: "أكاديمية ريشيو للقهوة",
  demo: "وضع تجريبي: جميع البيانات والأسماء والأسئلة وهمية",
  draftCriteria: "معايير النجاح مسودة غير معتمدة",
  needsQuality: "يحتاج اعتماد الجودة",
  draft: "مسودة",
  approved: "معتمد",
  home: "الرئيسية", team: "المتدربون", import: "استيراد الموظفين", settings: "الإعدادات",
  login: "تسجيل الدخول", logout: "تسجيل الخروج", email: "البريد الإلكتروني", sendLink: "أرسل رابط الدخول",
  linkSent: "إذا كان البريد مسجلًا فستصلك رسالة فيها رابط الدخول.", loginError: "تعذّر تسجيل الدخول. حاول مرة أخرى.",
  notLinked: "حسابك غير مرتبط بسجل موظف نشط. راجع مسؤول الأكاديمية.",
  notConfigured: "لم تُضبط إعدادات Supabase بعد. راجع README.",
  noEnrollment: "لا يوجد تسجيل في أي مرحلة حتى الآن.",
  stage: "المرحلة", branch: "الفرع", day: "اليوم", of: "من", startDate: "تاريخ البداية",
  notStarted: "لم تبدأ الدورة بعد", courseEnded: "انتهت مدة الدورة",
  readiness: "حالة الجاهزية", fully: "جاهز بالكامل", partially: "جاهز جزئيًا", not: "غير جاهز",
  provisional: "نتيجة مبدئية",
  theory: "الاختبار النظري", field: "التقييم الميداني", critical: "البنود الحرجة",
  required: "المطلوب", notAssessed: "لم يُقيَّم بعد", startTest: "ابدأ الاختبار", retake: "إعادة الاختبار",
  assess: "تقييم ميداني", meets: "يحقق", doesNotMeet: "لا يحقق", criticalItem: "بند حرج", note: "ملاحظة",
  submit: "إرسال", back: "رجوع", view: "عرض", domain: "المجال", noScore: "لا يُقيَّم ولا يُحتسب حتى يُعتمد",
  answerAll: "أجب عن جميع البنود قبل الإرسال.", failed: "تعذّر تنفيذ العملية. تحقق من البيانات والصلاحيات.",
  noTests: "لا توجد اختبارات منشورة لهذه المرحلة.", noChecklists: "لا توجد قوائم فحص منشورة لهذه المرحلة.",
  csvHelp: "الأعمدة المطلوبة: employee_no, full_name_ar, role, branch_code. الاختيارية: full_name_en, email, stage, start_date (YYYY-MM-DD).",
  csvAtomic: "إذا وُجد خطأ في أي صف فلن يُستورد أي شيء.", csvFile: "ملف CSV", importBtn: "استيراد", imported: "تم استيراد الموظفين:",
  row: "صف", courseDays: "مدة الدورة (أيام)", theoryPass: "النظري (%)", fieldPass: "الميداني (%)", criticalPass: "البنود الحرجة (%)",
  save: "حفظ", saved: "تم الحفظ", resetsDraft: "أي تعديل يعيد المعايير إلى حالة مسودة.",
  courseDaysNote: "تغيير المدة يسري على التسجيلات الجديدة فقط.",
  branches: "الفروع", code: "الرمز", nameAr: "الاسم بالعربية", nameEn: "الاسم بالإنجليزية", add: "إضافة",
  demoUser: "المستخدم التجريبي", name: "الاسم", domainsTitle: "المجالات A–H", status: "الحالة",
  domainUnnamed: "الاسم لم يُحدد", empty: "لا توجد بيانات.",
};
export type Dict = typeof ar;
const en: Dict = {
  app: "Ratio Coffee Academy",
  demo: "Demo mode: all data, names and questions are fake",
  draftCriteria: "Pass criteria are an unapproved draft",
  needsQuality: "Needs Quality approval",
  draft: "Draft",
  approved: "Approved",
  home: "Home", team: "Trainees", import: "Import employees", settings: "Settings",
  login: "Sign in", logout: "Sign out", email: "Email", sendLink: "Send sign-in link",
  linkSent: "If this email is registered, a sign-in link is on its way.", loginError: "Sign-in failed. Please try again.",
  notLinked: "Your account is not linked to an active employee. Contact the academy administrator.",
  notConfigured: "Supabase is not configured yet. See README.",
  noEnrollment: "Not enrolled in any stage yet.",
  stage: "Stage", branch: "Branch", day: "Day", of: "of", startDate: "Start date",
  notStarted: "Course has not started", courseEnded: "Course period has ended",
  readiness: "Readiness", fully: "Fully Ready", partially: "Partially Ready", not: "Not Ready",
  provisional: "Provisional",
  theory: "Theory test", field: "Field assessment", critical: "Critical items",
  required: "Required", notAssessed: "Not assessed yet", startTest: "Start test", retake: "Retake test",
  assess: "Field assessment", meets: "Meets", doesNotMeet: "Does Not Meet", criticalItem: "Critical", note: "Note",
  submit: "Submit", back: "Back", view: "View", domain: "Domain", noScore: "Not assessed or scored until approved",
  answerAll: "Answer every item before submitting.", failed: "The operation failed. Check the data and your permissions.",
  noTests: "No published tests for this stage.", noChecklists: "No published checklists for this stage.",
  csvHelp: "Required columns: employee_no, full_name_ar, role, branch_code. Optional: full_name_en, email, stage, start_date (YYYY-MM-DD).",
  csvAtomic: "If any row has an error, nothing is imported.", csvFile: "CSV file", importBtn: "Import", imported: "Employees imported:",
  row: "Row", courseDays: "Course length (days)", theoryPass: "Theory (%)", fieldPass: "Field (%)", criticalPass: "Critical items (%)",
  save: "Save", saved: "Saved", resetsDraft: "Any change returns the criteria to draft.",
  courseDaysNote: "A new length applies to new enrollments only.",
  branches: "Branches", code: "Code", nameAr: "Arabic name", nameEn: "English name", add: "Add",
  demoUser: "Demo user", name: "Name", domainsTitle: "Domains A–H", status: "Status",
  domainUnnamed: "Name not set", empty: "No data.",
};
export const dicts: Record<Locale, Dict> = { ar, en };
/** Picks the localized text, falling back to the other language. */
export const pick = (l: Locale, arText: string | null, enText: string | null) =>
  (l === "ar" ? arText ?? enText : enText ?? arText) ?? "";

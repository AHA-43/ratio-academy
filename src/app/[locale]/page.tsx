import { dicts, type Locale } from "@/lib/i18n";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return <main className="p-6 text-2xl font-bold">{dicts[locale as Locale].app}</main>;
}

import { db } from "@/server/db";
import { notFound } from "next/navigation";
import Image from "next/image";
import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ resortSlug: string }>;
}): Promise<Metadata> {
  const { resortSlug } = await params;
  const resort = await db.resort.findUnique({
    where: { slug: resortSlug },
    select: { name: true },
  });
  return { title: resort ? `Book — ${resort.name}` : "Book Now" };
}

export default async function BookingLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ resortSlug: string }>;
}) {
  const { resortSlug } = await params;
  const resort = await db.resort.findUnique({
    where: { slug: resortSlug, isActive: true },
    select: {
      name: true, logoUrl: true, coverImageUrl: true,
      phone: true, email: true, website: true,
      city: true, country: true,
    },
  });

  if (!resort) notFound();

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {resort.logoUrl ? (
              <Image src={resort.logoUrl} alt={resort.name} width={40} height={40}
                className="h-10 w-auto object-contain" />
            ) : (
              <div className="h-10 w-10 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-lg">
                {resort.name[0]}
              </div>
            )}
            <div>
              <p className="font-semibold text-slate-900 leading-tight">{resort.name}</p>
              {(resort.city || resort.country) && (
                <p className="text-xs text-slate-500">{[resort.city, resort.country].filter(Boolean).join(", ")}</p>
              )}
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-xs text-slate-500">
            {resort.phone && <a href={`tel:${resort.phone}`} className="hover:text-slate-800">{resort.phone}</a>}
            {resort.email && <a href={`mailto:${resort.email}`} className="hover:text-slate-800">{resort.email}</a>}
          </div>
        </div>
      </header>

      {/* Cover Image */}
      {resort.coverImageUrl && (
        <div className="relative h-40 sm:h-56 overflow-hidden">
          <Image src={resort.coverImageUrl} alt={resort.name} fill
            className="object-cover" priority />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-slate-50/80" />
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 py-6">
        {children}
      </main>

      {/* Footer */}
      <footer className="mt-12 border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-400">
        <p>© {new Date().getFullYear()} {resort.name} · Secure booking powered by Stripe</p>
        {resort.website && (
          <a href={resort.website} target="_blank" rel="noopener noreferrer"
            className="mt-1 block hover:text-slate-600">
            {resort.website}
          </a>
        )}
      </footer>
    </div>
  );
}

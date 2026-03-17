import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/server/db";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { TRPCReactProvider } from "@/lib/trpc/provider";

interface DashboardLayoutProps {
  children: React.ReactNode;
  params: Promise<{ resortSlug: string }>;
}

export default async function DashboardLayout({ children, params }: DashboardLayoutProps) {
  const { resortSlug } = await params;
  const { userId } = await auth();

  if (!userId) redirect("/sign-in");

  const user = await db.user.findUnique({ where: { clerkId: userId } });
  if (!user) redirect("/sign-in");

  const resort = await db.resort.findUnique({ where: { slug: resortSlug } });
  if (!resort) redirect("/");

  const staff = await db.staff.findUnique({
    where: { userId_resortId: { userId: user.id, resortId: resort.id } },
  });

  if (!staff?.isActive) redirect("/");

  return (
    <TRPCReactProvider resortSlug={resortSlug}>
      <div className="flex h-screen overflow-hidden bg-slate-50">
        <Sidebar
          resortSlug={resortSlug}
          resortName={resort.name}
          userRole={staff.role}
        />
        <div className="flex flex-1 flex-col overflow-hidden">
          <Header resortName={resort.name} resortSlug={resortSlug} />
          <main className="flex-1 overflow-y-auto p-6">
            {children}
          </main>
        </div>
      </div>
    </TRPCReactProvider>
  );
}

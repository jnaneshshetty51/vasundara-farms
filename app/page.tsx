import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "@/server/db";
import Link from "next/link";

export default async function HomePage() {
  const { userId } = await auth();

  if (userId) {
    // Upsert the user so local dev works without the Clerk webhook firing
    const clerkUser = await currentUser();
    const user = await db.user.upsert({
      where: { clerkId: userId },
      update: {},
      create: {
        clerkId: userId,
        email: clerkUser?.emailAddresses[0]?.emailAddress ?? "",
        firstName: clerkUser?.firstName ?? undefined,
        lastName: clerkUser?.lastName ?? undefined,
        imageUrl: clerkUser?.imageUrl ?? undefined,
      },
    });
    const staff = await db.staff.findFirst({
      where: { userId: user.id, isActive: true },
      include: { resort: true },
      orderBy: { createdAt: "desc" },
    });
    if (staff?.resort) {
      redirect(`/${staff.resort.slug}/overview`);
    }

    // Logged in but no staff record — not authorized
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-green-50 to-emerald-100">
        <div className="max-w-md text-center px-6">
          <div className="mb-6 flex items-center justify-center gap-3">
            <div className="h-12 w-12 rounded-xl bg-emerald-700 flex items-center justify-center">
              <span className="text-2xl">🌿</span>
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Vasundara Farms</h1>
          </div>
          <div className="rounded-xl border border-red-200 bg-red-50 px-6 py-5 mb-6">
            <p className="text-red-700 font-medium">Access Denied</p>
            <p className="text-sm text-red-600 mt-1">
              Your account is not authorised to access this system.
              Please contact the administrator to get access.
            </p>
          </div>
          <Link
            href="/sign-in"
            className="text-sm text-emerald-700 underline underline-offset-4 hover:text-emerald-900"
          >
            Sign in with a different account
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-green-50 to-emerald-100">
      <div className="max-w-md text-center px-6">
        <div className="mb-6 flex items-center justify-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-emerald-700 flex items-center justify-center">
            <span className="text-2xl">🌿</span>
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Vasundara Farms</h1>
        </div>
        <p className="text-gray-600 mb-8">
          Internal management system. Authorised personnel only.
        </p>
        <Link
          href="/sign-in"
          className="rounded-lg bg-emerald-700 px-8 py-3 text-white font-medium hover:bg-emerald-800 transition-colors"
        >
          Sign In
        </Link>
      </div>
    </div>
  );
}

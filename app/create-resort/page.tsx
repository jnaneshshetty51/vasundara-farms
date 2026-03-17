import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/server/db";
import CreateResortClientPage from "./_form";

// This page is only accessible for first-time setup.
// Once the Vasundara Farms property has been initialised in the database,
// all subsequent visitors are redirected to the home page.
export default async function CreateResortPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const existing = await db.resort.findFirst();
  if (existing) redirect("/");

  return <CreateResortClientPage />;
}

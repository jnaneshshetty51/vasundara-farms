import { redirect } from "next/navigation";

export default function SignUpPage() {
  // Self-registration is disabled. New staff are added by the administrator.
  redirect("/sign-in");
}

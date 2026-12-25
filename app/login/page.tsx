import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/server/auth";
import { getLoginMethods } from "@/lib/server/settings";
import LoginForm from "./LoginForm";

export const metadata = { title: "Sign in" };

export default async function LoginPage(props: PageProps<"/login">) {
  const [user, methods, sp] = await Promise.all([getCurrentUser(), getLoginMethods(), props.searchParams]);
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/";
  if (user) redirect(next);
  const error = typeof sp.error === "string" ? sp.error : null;
  return <LoginForm methods={methods} next={next} initialError={error} />;
}

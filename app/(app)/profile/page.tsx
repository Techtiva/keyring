import { requireUser } from "@/lib/server/auth";
import Profile from "./Profile";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  return <Profile user={await requireUser()} />;
}

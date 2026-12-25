import ItemForm from "@/components/ItemForm";
import { requireUser } from "@/lib/server/auth";
import { itemFormData } from "@/lib/server/form-data";

export const metadata = { title: "Add item" };

export default async function NewItemPage() {
  const user = await requireUser();
  return <ItemForm item={null} currentUserId={user.id} {...await itemFormData()} />;
}

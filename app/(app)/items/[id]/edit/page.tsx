import { notFound } from "next/navigation";
import ItemForm from "@/components/ItemForm";
import { requireUser } from "@/lib/server/auth";
import { itemFormData } from "@/lib/server/form-data";
import { getItem } from "@/lib/server/items";

export const metadata = { title: "Edit item" };

export default async function EditItemPage(props: PageProps<"/items/[id]/edit">) {
  const user = await requireUser();
  const { id } = await props.params;
  const item = await getItem(id);
  if (!item) notFound();
  return <ItemForm item={item} currentUserId={user.id} {...await itemFormData()} />;
}

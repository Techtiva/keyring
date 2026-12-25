import { query } from "./db";
import { getSettings } from "./settings";
import type { OwnerOption } from "@/components/ItemForm";

/** Lookups for the item form: owners and previously used values for autocomplete. */
export async function itemFormData() {
  const [owners, tags, systems, teams, n] = await Promise.all([
    query<OwnerOption>(
      "SELECT id, coalesce(display_name, username) AS name, email FROM users WHERE NOT disabled ORDER BY lower(coalesce(display_name, username))",
    ),
    query<{ v: string }>("SELECT DISTINCT unnest(tags) AS v FROM items ORDER BY 1"),
    query<{ v: string }>("SELECT DISTINCT system AS v FROM items WHERE system IS NOT NULL ORDER BY 1"),
    query<{ v: string }>("SELECT DISTINCT responsible_team AS v FROM items WHERE responsible_team IS NOT NULL ORDER BY 1"),
    getSettings("notifications"),
  ]);
  return {
    owners,
    knownTags: tags.map((r) => r.v),
    knownSystems: systems.map((r) => r.v),
    knownTeams: teams.map((r) => r.v),
    defaultReminderDays: n.reminderDays,
  };
}

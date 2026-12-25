import { migrate } from "./migrations";
import { seedDefaultAdmin } from "./users";
import { startScheduler } from "./scheduler";

/** Runs once per server start: migrate the schema, seed the admin, start background jobs. */
export async function bootstrap() {
  if (!process.env.DATABASE_URL) {
    console.error("[keyring] DATABASE_URL is not set; the app cannot start properly.");
    return;
  }
  let attempt = 0;
  for (;;) {
    try {
      await migrate();
      await seedDefaultAdmin();
      break;
    } catch (err) {
      attempt++;
      if (attempt >= 10) throw err;
      console.error(`[keyring] database not ready (attempt ${attempt}/10): ${(err as Error).message}`);
      await new Promise((r) => setTimeout(r, Math.min(30_000, 2000 * attempt)));
    }
  }
  startScheduler();
}

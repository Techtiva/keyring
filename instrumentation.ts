export async function register() {
  // Only the Node.js server runtime talks to the database.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { bootstrap } = await import("./lib/server/bootstrap");
  await bootstrap();
}

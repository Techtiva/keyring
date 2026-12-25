import { z } from "zod";
import { ApiError, withAuth, json, readJson } from "@/lib/server/api";
import { getSettings } from "@/lib/server/settings";
import { SETTINGS_SCHEMAS } from "@/lib/server/settings-schema";
import { emailLayout, sendMail } from "@/lib/server/mailer";
import { SECRET_MASK, type SmtpSettings } from "@/lib/shared/types";

const body = z.object({ to: z.email(), settings: z.record(z.string(), z.unknown()) });

/** Sends a test email using the settings currently in the form (not yet saved). */
export const POST = withAuth("admin", async (req) => {
  const b = body.parse(await readJson(req));
  const form = SETTINGS_SCHEMAS.smtp.parse(b.settings) as unknown as SmtpSettings;
  const saved = await getSettings("smtp");
  const smtp: SmtpSettings = { ...saved, ...form, password: form.password === SECRET_MASK ? saved.password : form.password };
  const branding = await getSettings("branding");
  try {
    await sendMail(
      {
        to: [b.to],
        subject: `[${branding.appName}] Test email`,
        text: `This is a test email from ${branding.appName}. SMTP is working.`,
        html: emailLayout({ appName: branding.appName, color: branding.primaryColor, title: "SMTP is working", body: `<p>This is a test email from ${branding.appName}. If you can read this, reminders will be delivered.</p>` }),
      },
      smtp,
    );
  } catch (err) {
    throw new ApiError(400, `Sending failed: ${(err as Error).message}`);
  }
  return json({ ok: true });
});

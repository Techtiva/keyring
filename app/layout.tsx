import type { Metadata } from "next";
import InitColorSchemeScript from "@mui/material/InitColorSchemeScript";
import Providers from "@/components/Providers";
import { getPublicBranding } from "@/lib/server/settings";

// Everything depends on runtime settings stored in the database.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const b = await getPublicBranding();
  return {
    title: { default: b.appName, template: `%s · ${b.appName}` },
    description: b.tagline,
    icons: { icon: b.faviconUrl },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const branding = await getPublicBranding();
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <InitColorSchemeScript attribute="class" defaultMode={branding.defaultMode} />
        <Providers branding={branding}>{children}</Providers>
      </body>
    </html>
  );
}

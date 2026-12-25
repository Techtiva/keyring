import { requireUser } from "@/lib/server/auth";
import { forceLocalLogin, getAppUrl, getPublicBranding, getSettingsForClient } from "@/lib/server/settings";
import { entraRedirectUri } from "@/lib/server/entra";
import { samlUrls } from "@/lib/server/saml";
import SettingsTabs from "./SettingsTabs";

export const metadata = { title: "Settings" };

export default async function SettingsPage(props: PageProps<"/admin/settings">) {
  await requireUser("admin");
  const [branding, local, entra, saml, ldap, smtp, notifications, publicBranding, appUrl, redirectUri, samlInfo, sp] = await Promise.all([
    getSettingsForClient("branding"),
    getSettingsForClient("auth.local"),
    getSettingsForClient("auth.entra"),
    getSettingsForClient("auth.saml"),
    getSettingsForClient("ldap"),
    getSettingsForClient("smtp"),
    getSettingsForClient("notifications"),
    getPublicBranding(),
    getAppUrl(),
    entraRedirectUri(),
    samlUrls(),
    props.searchParams,
  ]);
  return (
    <SettingsTabs
      initialTab={typeof sp.tab === "string" ? sp.tab : "branding"}
      initial={{ branding, "auth.local": local, "auth.entra": entra, "auth.saml": saml, ldap, smtp, notifications }}
      logoUrl={publicBranding.logoUrl}
      faviconUrl={publicBranding.faviconUrl}
      info={{ appUrl, entraRedirectUri: redirectUri, samlAcs: samlInfo.acs, samlMetadata: samlInfo.metadata, forceLocal: forceLocalLogin(), envAppUrl: process.env.APP_URL ?? "" }}
    />
  );
}

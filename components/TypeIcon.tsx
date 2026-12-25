"use client";

import KeyIcon from "@mui/icons-material/KeyOutlined";
import CertIcon from "@mui/icons-material/WorkspacePremiumOutlined";
import TokenIcon from "@mui/icons-material/TokenOutlined";
import PasswordIcon from "@mui/icons-material/PasswordOutlined";
import LicenseIcon from "@mui/icons-material/ReceiptLongOutlined";
import DomainIcon from "@mui/icons-material/LanguageOutlined";
import OtherIcon from "@mui/icons-material/CategoryOutlined";
import type { SvgIconProps } from "@mui/material/SvgIcon";
import type { ItemType } from "@/lib/shared/types";

const ICONS: Record<ItemType, React.ComponentType<SvgIconProps>> = {
  api_key: KeyIcon,
  certificate: CertIcon,
  token: TokenIcon,
  secret: PasswordIcon,
  license: LicenseIcon,
  domain: DomainIcon,
  other: OtherIcon,
};

export default function TypeIcon({ type, ...props }: { type: ItemType } & SvgIconProps) {
  const Icon = ICONS[type] ?? OtherIcon;
  return <Icon {...props} />;
}

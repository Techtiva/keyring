"use client";

import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { useColorScheme } from "@mui/material/styles";
import DarkModeIcon from "@mui/icons-material/DarkModeOutlined";
import LightModeIcon from "@mui/icons-material/LightModeOutlined";

/** Flips between light and dark. The choice is remembered in this browser. */
export default function ThemeToggle() {
  const { mode, systemMode, setMode } = useColorScheme();
  if (!mode) return <IconButton disabled aria-label="Theme" sx={{ width: 40, height: 40 }} />;
  const effective = mode === "system" ? systemMode : mode;
  const dark = effective === "dark";
  return (
    <Tooltip title={dark ? "Switch to light mode" : "Switch to dark mode"}>
      <IconButton onClick={() => setMode(dark ? "light" : "dark")} aria-label="Toggle light/dark mode">
        {dark ? <LightModeIcon /> : <DarkModeIcon />}
      </IconButton>
    </Tooltip>
  );
}

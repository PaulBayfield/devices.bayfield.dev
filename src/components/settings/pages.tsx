// Devices' settings: the shared pages from @paulbayfield/ui with Devices' rows in them, plus This
// computer, Data, Computers and (for admins) Users and the internal API. And Devices' own shortcuts,
// listed with the shared ones.

import {
  AboutPage,
  Database,
  Info,
  Keyboard,
  Monitor,
  PreferencesPage,
  Share,
  ShortcutsPage,
  Shield,
  Sliders,
  UserIcon,
  Users,
  type AppShortcut,
  type SettingsGroup,
} from "@paulbayfield/ui";
import type { AppContextValue } from "../../lib/app";
import { useSettings } from "../../lib/settings";
import { DataPage, DevicesPreferences, DevicesProfilePage, DevicesSecurityPage, ThisComputerPage } from "./AccountPages";
import { AboutRows, ComputersPage, InternalPage, UsersPage } from "./AdminPages";

export function useShortcuts({ visible, route, openDevice, refresh, refreshing }: AppContextValue): AppShortcut[] {
  const { t } = useSettings();
  return [
    { keys: ["R"], label: t("scRefresh"), key: "r", run: () => void refresh(), enabled: !refreshing },
    {
      keys: ["J", "K"],
      label: t("scNextDevice"),
      key: ["j", "k"],
      enabled: visible.length > 0,
      run: (k) => {
        const at = route.name === "device" ? visible.findIndex((d) => d.id === route.id) : -1;
        const next = k === "j" ? (at + 1) % visible.length : (at - 1 + visible.length) % visible.length;
        openDevice(visible[next].id);
      },
    },
  ];
}

export function useSettingsPages({ me }: AppContextValue, shortcuts: AppShortcut[]): SettingsGroup[] {
  const { t } = useSettings();
  const manage = me.role === "admin" && !me.readOnly;
  return [
    {
      label: t("settings"),
      items: [
        { id: "profile", label: t("profile"), icon: <UserIcon />, render: () => <DevicesProfilePage /> },
        {
          id: "preferences",
          label: t("preferences"),
          icon: <Sliders />,
          render: () => (
            <PreferencesPage appName={t("appName")}>
              <DevicesPreferences />
            </PreferencesPage>
          ),
        },
        { id: "thisComputer", label: t("thisComputer"), icon: <Monitor />, render: () => <ThisComputerPage /> },
        { id: "security", label: t("security"), icon: <Shield />, render: () => <DevicesSecurityPage /> },
        { id: "data", label: t("data"), icon: <Database />, render: () => <DataPage /> },
      ],
    },
    {
      label: t("appName"),
      items: [
        { id: "computers", label: t("computers"), icon: <Monitor />, render: () => <ComputersPage /> },
        { id: "shortcuts", label: t("shortcuts"), icon: <Keyboard />, render: () => <ShortcutsPage shortcuts={shortcuts} panel /> },
        ...(manage
          ? [
              { id: "users", label: t("users"), icon: <Users />, render: () => <UsersPage /> },
              { id: "internal", label: t("internal"), icon: <Share />, render: () => <InternalPage /> },
            ]
          : []),
        {
          id: "about",
          label: t("about"),
          icon: <Info />,
          render: () => (
            <AboutPage appName={t("appName")} description={t("aboutText")} repo="PaulBayfield/devices.bayfield.dev">
              <AboutRows />
            </AboutPage>
          ),
        },
      ],
    },
  ];
}

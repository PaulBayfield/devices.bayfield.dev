// Device preferences, kept in localStorage: the shared ones (theme, language, layout) from
// @paulbayfield/ui, plus Devices' own (sorting, the desktop app's tray and notifications).

import { createSettings, type BaseSettings } from "@paulbayfield/ui";
import { strings, type StringKey } from "./i18n";
import { devicesFormats } from "./formats";

export type { Theme } from "@paulbayfield/ui";

export interface Settings extends BaseSettings {
  sort: "battery" | "name";
  /** List the devices that aren't connected. */
  showOffline: boolean;
  /** Hide serial numbers and addresses (for screenshots). */
  hideIdentifiers: boolean;
  /** Desktop app: closing the window keeps it running in the tray. */
  closeToTray: boolean;
  /** Desktop app: a notification when a device runs low. */
  lowBatteryNotifications: boolean;
}

const store = createSettings<Settings, StringKey, ReturnType<typeof devicesFormats>>({
  app: "devices",
  defaults: { sort: "battery", showOffline: true, hideIdentifiers: true, closeToTray: true, lowBatteryNotifications: true },
  strings,
  formats: devicesFormats,
});

export const SettingsProvider = store.SettingsProvider;
export const useSettings = store.useSettings;

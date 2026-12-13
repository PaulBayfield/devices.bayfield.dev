// Devices' results in the search palette (Ctrl+K): the lists, the devices and the computers. The
// shell adds the settings pages.

import { useCallback } from "react";
import { BatteryCharging, BatteryLow, Devices, Monitor, type SearchResult, type SearchSource } from "@paulbayfield/ui";
import type { AppContextValue } from "../lib/app";
import { useSettings } from "../lib/settings";
import type { StringKey } from "../lib/i18n";
import { DeviceIcon } from "./DeviceIcon";

export function useSearch({ overview, navigate, setQuery, openDevice }: AppContextValue): SearchSource {
  const { t } = useSettings();
  return useCallback(
    (q, keep) => {
      const out: SearchResult[] = [];
      if (q) {
        const lists: [StringKey, React.ReactNode, () => void][] = [
          ["allDevices", <Devices size={16} />, () => navigate({ name: "devices" })],
          ["lowBattery", <BatteryLow size={16} />, () => (navigate({ name: "devices" }), setQuery({ filter: "low" }, true))],
          ["charging", <BatteryCharging size={16} />, () => (navigate({ name: "devices" }), setQuery({ filter: "charging" }, true))],
        ];
        for (const [label, icon, run] of lists) if (keep(t(label))) out.push({ key: `page:${label}`, section: t("pages"), title: t(label), icon, run });
      }
      for (const d of (overview?.devices ?? []).filter((d) => keep(d.name) || (!!q && (keep(d.model) || keep(d.host?.name ?? "")))).slice(0, q ? 20 : 8)) {
        out.push({
          key: `device:${d.id}`,
          section: t("devices"),
          title: d.name,
          extra: d.battery?.percent != null ? `${d.battery.percent}%` : d.model,
          icon: <DeviceIcon kind={d.kind} size={16} />,
          run: () => openDevice(d.id),
        });
      }
      if (q)
        for (const h of (overview?.hosts ?? []).filter((h) => keep(h.name)))
          out.push({ key: `host:${h.id}`, section: t("computers"), title: h.name, extra: h.online ? t("online") : t("offline"), icon: <Monitor size={16} />, run: () => navigate({ name: "devices", host: h.id }) });
      return out;
    },
    [overview, t, navigate, setQuery, openDevice],
  );
}

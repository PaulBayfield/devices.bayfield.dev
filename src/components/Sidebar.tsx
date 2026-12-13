import type { ReactNode } from "react";
import { isCharging, isLow, useApp, type ListFilter } from "../lib/app";
import { useSettings } from "../lib/settings";
import { BatteryCharging, BatteryLow, Devices, Monitor } from "@paulbayfield/ui";
import { DeviceIcon } from "./DeviceIcon";
import { batteryTone } from "./devices/Battery";

/** Devices' rows in the shared sidebar: the lists, then the computers and the devices. */
export function DevicesSidebar() {
  const { t, f } = useSettings();
  const { overview, list, route, navigate, setQuery, openDevice } = useApp();
  const devices = overview?.devices ?? [];
  const onDevices = route.name === "devices";
  const hostFilter = route.name === "devices" ? route.host : undefined;

  const lists: { id: ListFilter; label: string; icon: ReactNode; count: number }[] = [
    { id: "all", label: t("allDevices"), icon: <Devices />, count: devices.length },
    { id: "low", label: t("lowBattery"), icon: <BatteryLow />, count: devices.filter(isLow).length },
    { id: "charging", label: t("charging"), icon: <BatteryCharging />, count: devices.filter(isCharging).length },
  ];

  return (
    <>
      <nav className="sidebar-nav">
        {lists.map((l) => (
          <button
            key={l.id}
            className={`sidebar-row${onDevices && !hostFilter && list === l.id ? " active" : ""}`}
            onClick={() => {
              navigate({ name: "devices" });
              if (l.id !== "all") setQuery({ filter: l.id }, true);
            }}
          >
            {l.icon}
            <span className="row-label">{l.label}</span>
            <span className="row-meta">{overview && l.count ? f.number(l.count) : ""}</span>
          </button>
        ))}
      </nav>

      {/* Only the lists scroll; the header stays put. */}
      <div className="sidebar-scroll">
        {(overview?.hosts.length ?? 0) > 0 && (
          <div className="sidebar-group sidebar-computers">
            <div className="sidebar-group-title">{t("computers")}</div>
            {overview!.hosts.map((h) => (
              <button key={h.id} className={`sidebar-row${hostFilter === h.id ? " active" : ""}`} onClick={() => navigate({ name: "devices", host: h.id })}>
                <Monitor />
                <span className="row-label">{h.name}</span>
                <span className={`status-dot${h.online ? " on" : ""}`} title={h.online ? t("online") : t("offline")} />
              </button>
            ))}
          </div>
        )}
        {devices.length > 0 && (
          <div className="sidebar-group">
            <div className="sidebar-group-title">{t("devices")}</div>
            {devices.map((d) => (
              <button
                key={d.id}
                className={`sidebar-row${route.name === "device" && route.id === d.id ? " active" : ""}${d.connected ? "" : " empty"}`}
                title={d.name}
                onClick={() => openDevice(d.id)}
              >
                <DeviceIcon kind={d.kind} />
                <span className="row-label">{d.name}</span>
                <span className={`row-meta tabular tone-${batteryTone(d.battery?.percent ?? null)}`}>{d.battery?.percent != null ? `${d.battery.percent}%` : ""}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

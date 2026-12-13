import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell, Refresh, SignIn, ToastProvider, invalidate, setLiveInterval, useApi, useAuth, useToast } from "@paulbayfield/ui";
import { isTauri, setConnection, type Device, type Me, type Overview, type ServerInfo } from "./lib/api";
import { refreshAgent, useLocalAgent } from "./lib/agent";
import { AppContext, matches, sortDevices, type AppContextValue, type ListFilter } from "./lib/app";
import { useRouter } from "./lib/router";
import { SettingsProvider, useSettings } from "./lib/settings";
import { loadConnection, saveConnection, useDesktopSync } from "./lib/desktop";
import { useLowBatteryNotifications } from "./lib/notifications";
import { DevicesSidebar } from "./components/Sidebar";
import { Connect } from "./components/Connect";
import { WindowControls } from "./components/WindowControls";
import { useSearch } from "./components/search";
import { useSettingsPages, useShortcuts } from "./components/settings/pages";
import { Dashboard } from "./components/devices/Dashboard";
import { DevicePage } from "./components/devices/DevicePage";
import { DevicePanel } from "./components/devices/DevicePanel";
import { LinkPage } from "./components/devices/LinkPage";

// The batteries move: refetch every 15 seconds rather than every minute.
setLiveInterval(15_000);

export default function App() {
  return (
    <SettingsProvider>
      <ToastProvider>
        <Root />
      </ToastProvider>
    </SettingsProvider>
  );
}

/** The desktop app first needs a server and a key; the web app is on its server already. */
function Root() {
  const [connected, setConnected] = useState<boolean | null>(isTauri ? null : true);
  useEffect(() => {
    if (!isTauri) return;
    void loadConnection().then((c) => {
      setConnection(c);
      setConnected(!!c);
    });
  }, []);
  if (connected === null) return <div className="splash" />;
  if (!connected) return <Connect onConnected={() => setConnected(true)} />;
  return <SignedIn onDisconnected={() => setConnected(false)} />;
}

function SignedIn({ onDisconnected }: { onDisconnected: () => void }) {
  const router = useRouter();
  const { t } = useSettings();
  // The desktop app: its server gone, or its key deleted, means connecting again.
  const { me, setMe, reload, signOut, signinError } = useAuth<Me>(isTauri ? { onUnreachable: onDisconnected, onSignedOut: onDisconnected } : {});

  if (me === undefined) return <div className="splash" />;
  if (me === null) return <SignIn appName={t("appName")} tagline={t("signInTagline")} error={signinError} onSignedIn={reload} />;
  return (
    <Shell
      me={me}
      setMe={setMe}
      router={router}
      signOut={isTauri ? () => void saveConnection(null).finally(onDisconnected) : signOut}
    />
  );
}

function Shell({ me, setMe, router, signOut }: { me: Me; setMe: (me: Me) => void; router: ReturnType<typeof useRouter>; signOut: () => void }) {
  const { settings, t } = useSettings();
  const toast = useToast();
  const [refreshing, setRefreshing] = useState(false);
  const server = useApi<ServerInfo>("/app/server").data;
  const overviewReq = useApi<Overview>("/app/overview", true);
  const local = useLocalAgent();
  useDesktopSync(settings.closeToTray, t);

  const r = router.route;
  const list: ListFilter = (["low", "charging"] as const).find((l) => l === router.query.filter) ?? "all";
  const hostId = r.name === "devices" ? r.host : undefined;
  // This computer's devices: the agent's live readings (every second while the app is open)
  // over what the server last heard, and the ones the server doesn't know yet (computer not
  // linked, or its report hasn't arrived).
  const overview = useMemo(() => {
    const data = overviewReq.data;
    if (!data || !local.devices) return data;
    const known = new Set(data.devices.map((d) => d.id));
    const here = local.info?.link ? data.hosts.find((h) => h.id === local.info!.link!.host_id) : undefined;
    const onlyHere: Device[] = [...local.devices.values()]
      .filter((d) => !known.has(d.id))
      .map((d) => ({
        ...d,
        first_seen_at: null,
        host: { id: here?.id ?? "this-computer", name: here?.name ?? local.info?.computer ?? "This computer", online: true },
      }));
    return {
      ...data,
      devices: [...data.devices.map((d) => {
        const here = local.devices!.get(d.id);
        if (!here) return d;
        return {
          ...d,
          connected: here.connected,
          battery: here.battery ?? d.battery,
          battery_updated_at: here.battery_updated_at ?? d.battery_updated_at,
          last_seen_at: here.last_seen_at ?? d.last_seen_at,
          error: here.error,
        };
      }), ...onlyHere],
    };
  }, [overviewReq.data, local.devices, local.info]);
  const visible = useMemo(
    () => sortDevices((overview?.devices ?? []).filter((d) => matches(d, list, hostId) && (settings.showOffline || d.connected)), settings.sort),
    [overview, list, hostId, settings.showOffline, settings.sort],
  );
  const device = r.name === "device" ? overview?.devices.find((d) => d.id === r.id) : undefined;
  useLowBatteryNotifications(overview?.devices, settings.lowBatteryNotifications, t);

  const reloadOverview = useCallback(() => {
    invalidate("/app/overview");
    overviewReq.reload();
  }, [overviewReq.reload]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      // The local agent polls at once and reports; the server then has the new readings.
      if (local.running) await refreshAgent();
      await new Promise((resolve) => setTimeout(resolve, 600));
      reloadOverview();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setRefreshing(false);
    }
  };

  const openDevice = (id: string | null) => router.navigate(id ? { name: "device", id } : { name: "devices" });

  const value: AppContextValue = {
    me,
    setMe,
    server,
    route: r,
    query: router.query,
    navigate: router.navigate,
    setQuery: router.setQuery,
    overview,
    reloadOverview,
    visible,
    list,
    host: hostId ? overview?.hosts.find((h) => h.id === hostId) : undefined,
    openDevice,
    local,
    isLocal: (id) => !!local.ids?.has(id),
    refresh,
    refreshing,
  };

  const listTitle = list === "low" ? t("lowBattery") : list === "charging" ? t("charging") : t("allDevices");
  const title =
    r.name === "link" ? (
      t("linkTitle")
    ) : r.name === "device" ? (
      <>
        <button className="crumb" onClick={() => openDevice(null)}>
          {t("devices")}
        </button>
        <span className="crumb-sep">/</span>
        <span>{device?.name ?? ""}</span>
      </>
    ) : (
      (value.host?.name ?? listTitle)
    );

  const shortcuts = useShortcuts(value);
  const settingsPages = useSettingsPages(value, shortcuts);
  const search = useSearch(value);

  return (
    <AppContext.Provider value={value}>
      <AppShell
        user={me}
        signOut={signOut}
        version={server?.version && server.version !== "dev" ? server.version : __APP_VERSION__}
        title={title}
        loading={overviewReq.loading && !overview}
        actions={
          <button className="text-button" title={`${t("refreshHint")} (R)`} disabled={refreshing} onClick={() => void refresh()}>
            <span className={refreshing ? "spin" : ""} style={{ display: "inline-flex" }}>
              <Refresh size={14} />
            </span>
            <span className="hide-mobile">{refreshing ? t("refreshing") : t("refresh")}</span>
          </button>
        }
        sidebar={<DevicesSidebar />}
        panel={<DevicePanel device={device} />}
        search={search}
        searchPlaceholder={t("searchPlaceholder")}
        settings={settingsPages}
        shortcuts={shortcuts}
        onEscape={() => {
          if (r.name !== "device") return false;
          openDevice(null);
          return true;
        }}
        windowControls={isTauri ? <WindowControls /> : undefined}
      >
        {overviewReq.error && !overview && <p className="notice error page-notice">{overviewReq.error}</p>}
        {r.name === "link" ? (
          <LinkPage />
        ) : r.name === "device" ? (
          device ? <DevicePage key={device.id} device={device} /> : overview && <p className="page muted">{t("noResults")}</p>
        ) : (
          <Dashboard />
        )}
      </AppShell>
    </AppContext.Provider>
  );
}

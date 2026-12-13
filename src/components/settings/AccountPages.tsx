import { ProfilePage, SecurityPage, Select, invalidate, useApi, ConfirmDialog, CopyButton, useToast, Download, Trash, PageHeader, Row, Switch } from "@paulbayfield/ui";
import { WebOnly } from "./WebOnly";
import { useEffect, useState } from "react";
import { notificationsAllowed } from "../../lib/notifications";
import { api, ApiError, isTauri, serverUrl, type ApiKey } from "../../lib/api";
import { linkThisComputer, unlinkAgent } from "../../lib/agent";
import { getAutostart, openExternal, setAutostart } from "../../lib/desktop";
import { useApp } from "../../lib/app";
import { useSettings } from "../../lib/settings";
import type { StringKey } from "../../lib/i18n";

// --- Profile ---

export function DevicesProfilePage() {
  const { t } = useSettings();
  const { me, server } = useApp();
  // Signed in with an API key (the desktop app): the profile is the web app's.
  if (me.readOnly)
    return (
      <>
        <PageHeader title={t("profile")} hint={me.email ?? me.id} />
        <WebOnly />
      </>
    );
  return (
    <ProfilePage provider={server?.oidc?.name}>
      <section className="settings-rows">
        <Row label={t(`role_${me.role}` as StringKey)} />
      </section>
    </ProfilePage>
  );
}

// --- Preferences ---

/** Devices' rows in the shared Preferences page, and the desktop app's own. */
export function DevicesPreferences() {
  const { t, settings, update } = useSettings();
  return (
    <>
      <section className="settings-rows">
        <Row label={t("sortLabel")}>
          <Select
            label={t("sortLabel")}
            value={settings.sort}
            onChange={(sort) => update({ sort })}
            options={[
              ["battery", t("sortBattery")],
              ["name", t("sortName")],
            ]}
          />
        </Row>
        <Row label={t("showOffline")}>
          <Switch checked={settings.showOffline} onChange={(showOffline) => update({ showOffline })} label={t("showOffline")} />
        </Row>
        <Row label={t("hideIdentifiers")} hint={t("hideIdentifiersHint")}>
          <Switch checked={settings.hideIdentifiers} onChange={(hideIdentifiers) => update({ hideIdentifiers })} label={t("hideIdentifiers")} />
        </Row>
      </section>
      {isTauri && <DesktopPreferences />}
    </>
  );
}

function DesktopPreferences() {
  const { t, settings, update } = useSettings();
  const [autostart, setAutostartState] = useState<boolean | null>(null);
  useEffect(() => {
    getAutostart().then(setAutostartState, () => setAutostartState(null));
  }, []);
  return (
    <section className="settings-rows">
      <h3>{t("desktop")}</h3>
      <Row label={t("closeToTray")} hint={t("closeToTrayHint")}>
        <Switch checked={settings.closeToTray} onChange={(closeToTray) => update({ closeToTray })} label={t("closeToTray")} />
      </Row>
      <Row label={t("lowBatteryNotifications")} hint={t("lowBatteryNotificationsHint")}>
        <Switch
          checked={settings.lowBatteryNotifications}
          label={t("lowBatteryNotifications")}
          onChange={(on) => {
            update({ lowBatteryNotifications: on });
            // Asked when turned on, rather than out of the blue at the first low battery.
            if (on) void notificationsAllowed(true);
          }}
        />
      </Row>
      <Row label={t("autostart")} hint={t("autostartHint")} disabled={autostart === null}>
        <Switch
          checked={!!autostart}
          disabled={autostart === null}
          label={t("autostart")}
          onChange={(on) => {
            void setAutostart(on).then(() => setAutostartState(on));
          }}
        />
      </Row>
    </section>
  );
}

// --- This computer: the agent the desktop app runs ---

export function ThisComputerPage() {
  return isTauri ? <ThisComputerDesktop /> : <ThisComputerWeb />;
}

/** In a browser there is no agent: the desktop app brings it. */
function ThisComputerWeb() {
  const { t } = useSettings();
  return (
    <>
      <PageHeader title={t("thisComputer")} hint={t("thisComputerHint")} />
      <p className="small muted">{t("controlInDesktop")}</p>
      <a className="primary-button" href="https://github.com/PaulBayfield/devices.bayfield.dev/releases/latest" target="_blank" rel="noreferrer">
        {t("getDesktop")}
      </a>
    </>
  );
}

function ThisComputerDesktop() {
  const { t } = useSettings();
  const { local, reloadOverview } = useApp();
  const toast = useToast();
  const [linking, setLinking] = useState<AbortController | null>(null);
  const info = local.info;

  const link = async () => {
    const abort = new AbortController();
    setLinking(abort);
    try {
      const name = await linkThisComputer(
        serverUrl(),
        info?.computer ?? "This computer",
        openExternal,
        async (secret) => {
          try {
            return await api<{ hostId: string; name: string; key: string }>("/app/link/claim", { headers: { "X-Link-Secret": secret } });
          } catch (e) {
            if (e instanceof ApiError && e.status === 404) return null; // not approved yet
            throw e;
          }
        },
        abort.signal,
      );
      toast(t("linkedAs", { name }));
      local.reloadInfo();
      reloadOverview();
    } catch (e) {
      if (!abort.signal.aborted) toast((e as Error).message, "error");
    } finally {
      setLinking(null);
    }
  };

  return (
    <>
      <PageHeader title={t("thisComputer")} hint={t("thisComputerHint")} />
      <section className="settings-rows">
        <Row label={info?.computer ?? "…"} hint={local.running ? t("agentRunning", { n: local.devices?.size ?? 0 }) : (local.error ?? t("agentStarting"))}>
          <span className={`status-dot${local.running ? " on" : ""}`} />
        </Row>
        <Row label={t("serverLink")} hint={info?.link ? t("linkedTo", { name: info.link.name, server: info.link.server }) : t("notLinked")}>
          {info?.link ? (
            <button
              className="text-button"
              onClick={async () => {
                await unlinkAgent();
                local.reloadInfo();
              }}
            >
              {t("unlink")}
            </button>
          ) : linking ? (
            <button className="text-button" onClick={() => linking.abort()}>
              {t("cancel")}
            </button>
          ) : (
            <button className="primary-button" onClick={() => void link()}>
              {t("linkComputer")}
            </button>
          )}
        </Row>
      </section>
      {linking && <p className="small muted">{t("linkWaiting")}</p>}
    </>
  );
}

// --- Security: sessions and API keys ---

export function DevicesSecurityPage() {
  const { me, server } = useApp();
  if (me.readOnly) return <SecurityReadOnly />;
  return (
    <SecurityPage provider={server?.oidc?.name}>
      <ApiKeys />
    </SecurityPage>
  );
}

/** An API key can't list or create keys, nor see the sessions. */
function SecurityReadOnly() {
  const { t } = useSettings();
  const { server } = useApp();
  return (
    <>
      <PageHeader title={t("security")} hint={t("securityHint", { name: server?.oidc?.name ?? "SSO" })} />
      <p className="small muted">{t("keysReadOnly")}</p>
      <WebOnly />
    </>
  );
}

/** Personal API keys: what the desktop app signs in with. */
function ApiKeys() {
  const { t, f } = useSettings();
  const keys = useApi<ApiKey[]>("/app/keys");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [created, setCreated] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ApiKey | null>(null);
  const toast = useToast();
  const reload = () => {
    invalidate("/app/keys");
    keys.reload();
  };

  return (
    <>
      <section>
        <h3>{t("apiKeys")}</h3>
        <p className="small muted">{t("apiKeysHint")}</p>
        {created && (
          <div className="key-reveal">
            <p className="small">{t("keyCreated")}</p>
            <div className="key-box">
              <code>{created}</code>
              <CopyButton text={created} />
            </div>
            <button className="text-button" onClick={() => setCreated(null)}>
              {t("done")}
            </button>
          </div>
        )}
        <div className="settings-list">
          {(keys.data ?? []).map((k) => (
            <div key={k.id} className="settings-list-row">
              <div className="settings-list-main">
                <span>{k.name}</span>
                <span className="small muted">{k.lastUsedAt ? t("lastUsed", { when: f.relative(k.lastUsedAt) }) : t("neverUsed")}</span>
              </div>
              <button className="icon-button small danger" title={t("delete")} aria-label={t("delete")} onClick={() => setDeleting(k)}>
                <Trash size={14} />
              </button>
            </div>
          ))}
        </div>
        {creating ? (
          <form
            className="inline-form"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const r = await api<{ key: string }>("/app/keys", { body: { name } });
                setCreated(r.key);
                setCreating(false);
                setName("");
                reload();
              } catch (err) {
                toast((err as Error).message, "error");
              }
            }}
          >
            <input className="text-field" autoFocus value={name} maxLength={80} placeholder={t("keyNamePlaceholder")} onChange={(e) => setName(e.target.value)} />
            <button type="button" className="text-button" onClick={() => setCreating(false)}>
              {t("cancel")}
            </button>
            <button className="primary-button">{t("create")}</button>
          </form>
        ) : (
          <button className="text-button" onClick={() => setCreating(true)}>
            {t("newKey")}
          </button>
        )}
      </section>

      {deleting && (
        <ConfirmDialog
          title={t("delete")}
          text={deleting.name}
          action={t("delete")}
          onConfirm={async () => {
            await api(`/app/keys/${deleting.id}`, { method: "DELETE" });
            reload();
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}


// --- Data ---

export function DataPage() {
  const { t } = useSettings();
  const toast = useToast();
  return (
    <>
      <PageHeader title={t("data")} />
      <section className="settings-rows">
        <Row label={t("exportData")} hint={t("exportHint")}>
          <button
            className="text-button"
            onClick={async () => {
              try {
                const data = await api<unknown>("/app/export");
                const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
                const a = document.createElement("a");
                a.href = url;
                a.download = `devices-${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(url);
              } catch (e) {
                toast((e as Error).message, "error");
              }
            }}
          >
            <Download size={14} />
            {t("download")}
          </button>
        </Row>
        {isTauri && <Row label={t("connectedTo", { url: serverUrl() })} />}
      </section>
    </>
  );
}

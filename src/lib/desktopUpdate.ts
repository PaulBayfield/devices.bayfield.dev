// The desktop app's own updates (Tauri updater): check, download with progress, install and restart.
// The server's "is a newer release out?" check is useUpdateCheck from @paulbayfield/ui.

import { useCallback, useEffect, useRef, useState } from "react";
import { isTauri } from "./api";

export type DesktopUpdate =
  | { status: "checking" | "upToDate" | "error" | "installing" }
  | { status: "available"; version: string }
  /** `progress` is 0–1, or null while the size isn't known yet. */
  | { status: "downloading"; version: string; progress: number | null };

export function useDesktopUpdate() {
  const [state, setState] = useState<DesktopUpdate>({ status: "checking" });
  const pending = useRef<import("@tauri-apps/plugin-updater").Update | null>(null);

  const check = useCallback(async () => {
    setState({ status: "checking" });
    try {
      const { check } = await import("@tauri-apps/plugin-updater");
      const update = await check();
      pending.current = update;
      setState(update ? { status: "available", version: update.version } : { status: "upToDate" });
    } catch (e) {
      console.error("Update check failed", e);
      setState({ status: "error" });
    }
  }, []);

  useEffect(() => {
    if (isTauri) void check();
  }, [check]);

  /** Downloads it, stops the agent (whose files the installer replaces), installs and restarts. */
  const install = useCallback(async () => {
    const update = pending.current;
    if (!update) return;
    try {
      let total = 0;
      let received = 0;
      setState({ status: "downloading", version: update.version, progress: null });
      await update.download((e) => {
        if (e.event === "Started") total = e.data.contentLength ?? 0;
        else if (e.event === "Progress") {
          received += e.data.chunkLength;
          setState({ status: "downloading", version: update.version, progress: total ? Math.min(received / total, 1) : null });
        }
      });
      setState({ status: "installing" });
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("agent_stop");
      // On Windows the installer closes the app and opens it again when it's done.
      await update.install();
      const { relaunch } = await import("@tauri-apps/plugin-process");
      await relaunch();
    } catch (e) {
      console.error("Update failed", e);
      setState({ status: "error" });
    }
  }, []);

  return { state, check, install };
}

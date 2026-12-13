// What an API key (the desktop app) can't do, with a link to the web app.

import { ExternalLink, serverUrl } from "@paulbayfield/ui";
import { openExternal } from "../../lib/desktop";
import { useSettings } from "../../lib/settings";

/** What an API key (the desktop app) can't do: a signed-in session on the web app can. */
export function WebOnly() {
  const { t } = useSettings();
  return (
    <div className="key-reveal">
      <p className="small">{t("webOnly")}</p>
      <button className="text-button" onClick={() => void openExternal(serverUrl())}>
        <ExternalLink size={14} />
        {t("openWebApp")}
      </button>
    </div>
  );
}

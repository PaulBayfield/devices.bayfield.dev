// Devices' formats, added to the shared ones (@paulbayfield/ui): moments, days and durations.

import type { Formats, Lang } from "@paulbayfield/ui";
import type { Translate } from "./i18n";

export function devicesFormats(lang: Lang, shared: Formats) {
  const { locale } = shared;
  const moment = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const day = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" });

  return {
    /** "Nov 11, 08:53". */
    moment: (t: string | Date | number) => moment.format(new Date(t)),
    day: (t: string | Date | number) => day.format(new Date(t)),
    /** "2 h 15 min". */
    duration(ms: number, tr: Translate): string {
      const minutes = Math.round(ms / 60_000);
      if (minutes < 1) return tr("underMinute");
      if (minutes < 60) return `${minutes} min`;
      const hours = Math.floor(minutes / 60);
      const d = lang === "fr" ? "j" : "d";
      if (hours < 24) return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
      return hours % 24 ? `${Math.floor(hours / 24)} ${d} ${hours % 24} h` : `${Math.floor(hours / 24)} ${d}`;
    },
  };
}

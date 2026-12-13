// A device's icon from its kind.

import { Devices, Headphones, MouseIcon, Phone, Speaker } from "@paulbayfield/ui";

export function DeviceIcon({ kind, size }: { kind: string; size?: number }) {
  if (kind === "headphones") return <Headphones size={size} />;
  if (kind === "speaker") return <Speaker size={size} />;
  if (kind === "mouse") return <MouseIcon size={size} />;
  if (kind === "phone") return <Phone size={size} />;
  return <Devices size={size} />;
}

import type { Metadata } from "next";
import { PageNotifications } from "@/components/espace/notifications";

export const metadata: Metadata = { title: "Notifications" };
export const instant = false; // session vérifiée à chaque navigation : voir ../layout.tsx

export default function NotificationsGestion() {
  return <PageNotifications role="gestionnaire" />;
}

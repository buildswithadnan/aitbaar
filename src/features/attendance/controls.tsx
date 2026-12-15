"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ActionButton } from "@/components/client";
import { closeAttendanceAction, manualAttendanceAction, openAttendanceAction } from "@/features/events/actions";

export function AttendanceToggle({ eventId, open, canOpen }: { eventId: string; open: boolean; canOpen: boolean }) {
  if (open) {
    return (
      <ActionButton variant="danger" action={() => closeAttendanceAction(eventId)} confirm="Close attendance? Participants will no longer be able to check in.">
        Close attendance
      </ActionButton>
    );
  }
  return (
    <ActionButton action={() => openAttendanceAction(eventId)} disabled={!canOpen}>
      Open attendance
    </ActionButton>
  );
}

export function ManualToggle({ eventId, participantId, present }: { eventId: string; participantId: string; present: boolean }) {
  return (
    <ActionButton
      variant="secondary"
      className="min-h-8 px-3 text-xs"
      action={() => manualAttendanceAction(eventId, participantId, !present)}
      confirm={present ? "Remove this participant's attendance record?" : "Mark this participant as present?"}
    >
      {present ? "Mark absent" : "Mark present"}
    </ActionButton>
  );
}

/** Keeps live statistics fresh while attendance is open. */
export function AutoRefresh({ enabled, intervalMs = 10000 }: { enabled: boolean; intervalMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, intervalMs);
    return () => clearInterval(id);
  }, [enabled, intervalMs, router]);
  return null;
}

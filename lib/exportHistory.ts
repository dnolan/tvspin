import { collection, getDocs } from "firebase/firestore";
import type { SpinResult } from "@/app/hooks/useSpinState";
import { toDateKey } from "@/lib/dates";
import { db } from "@/lib/firebase";

type Args = { gameId: string; names: string[]; history: SpinResult[]; remaining: string[] };

/** Downloads every spin and every logged watch (not just the ones on screen) as one JSON file. */
export async function exportHistory({ gameId, names, history, remaining }: Args): Promise<void> {
  if (!db) throw new Error("Firestore is not available.");
  const [watches, shows] = await Promise.all(
    ["watches", "shows"].map((name) => getDocs(collection(db!, "tvspin", gameId, name))),
  );
  const data = {
    app: "tvspin",
    exportedAt: new Date().toISOString(),
    names,
    remaining,
    history: history.map((spin) => ({ ...spin, night: toDateKey(new Date(spin.spunAt)) })),
    // Only what's needed: the documents also record who last edited them.
    watches: watches.docs.flatMap((doc) => {
      const { date, showTitle, season, episode, chooser, ratings, createdAt } = doc.data();
      if (typeof showTitle !== "string" || !showTitle.trim()) return [];
      // Entries from before multiple-per-day used the date as their doc ID.
      const day = typeof date === "string" ? date : doc.id;
      return [{ id: doc.id, date: day, showTitle, season, episode, chooser, ratings, createdAt }];
    }),
    shows: shows.docs.map((doc) => ({ id: doc.id, title: doc.data().title })),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `tvspin-${toDateKey(new Date())}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000); // Safari can drop the download if it goes at once
}

import { useRef, useState } from "react";
import { Link } from "react-router";
import { useLiveQuery } from "dexie-react-hooks";
import { CollectionView } from "@/components/CollectionView";
import { exportAll, importAll, listGames } from "@/lib/repo";

export function Collection() {
  const games = useLiveQuery(() => listGames(), []);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function handleExport() {
    const blob = await exportAll();
    const json = JSON.stringify(blob, null, 2);
    // Local date (sv locale formats as YYYY-MM-DD); toISOString would give
    // UTC and name a morning backup in Taiwan after the previous day.
    const stamp = new Date().toLocaleDateString("sv");
    const filename = `what-to-play-${stamp}.json`;
    const count = `${blob.games.length} game${blob.games.length === 1 ? "" : "s"}`;

    // On mobile, hand the file to the OS share sheet (Drive, AirDrop, Mail…)
    // so users can back it up without hunting for a downloaded file.
    const file = new File([json], filename, { type: "application/json" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "What To Play backup" });
        setStatus(`Shared backup of ${count}.`);
        return;
      } catch (e) {
        // User dismissed the share sheet — quietly do nothing.
        if ((e as Error).name === "AbortError") return;
        // Anything else: fall through to a plain download.
      }
    }

    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(`Exported ${count}.`);
  }

  async function handleImport(file: File) {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const { added, skipped } = await importAll(data);
      setStatus(`Imported ${added} new game${added === 1 ? "" : "s"} (${skipped} already in collection).`);
    } catch (e) {
      setStatus(`Import failed: ${(e as Error).message}`);
    }
  }

  return (
    <CollectionView
      title="My Collection"
      games={games}
      toolbar={
        <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleExport}
              disabled={!games || games.length === 0}
              className="text-sm btn-sticker active:btn-sticker-active bg-white px-3 py-2 disabled:opacity-50"
            >
              ⬇ Export / Share
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="text-sm btn-sticker active:btn-sticker-active bg-white px-3 py-2"
            >
              ⬆ Import JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImport(f);
                e.target.value = "";
              }}
            />
          </div>
          <Link
            to="/collection/add"
            className="btn-sticker active:btn-sticker-active bg-mint"
          >
            ➕ Add a game
          </Link>
        </div>
      }
      status={
        // Always rendered (hidden while empty) so screen readers already know
        // the live region when a message appears, and announce it.
        <p
          className={
            status
              ? "mb-4 text-sm text-cocoa/70 bg-cream/60 border-2 border-cocoa/30 rounded-xl px-3 py-2"
              : "sr-only"
          }
          role="status"
        >
          {status}
        </p>
      }
      emptyState={
        <div className="text-center text-cocoa/60 py-16">
          <p className="text-2xl mb-2">🎲 No games yet</p>
          <p>Tap &ldquo;Add a game&rdquo; to start your collection.</p>
        </div>
      }
    />
  );
}

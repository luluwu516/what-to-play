import { useState } from "react";
import { GameCover } from "./GameCover";
import { Modal } from "./Modal";
import { StatusBadge } from "./StatusBadge";
import { deleteGame, updateGame } from "@/lib/repo";
import { parseGameFields } from "@/lib/game-fields";
import type { Game } from "@/lib/types";

// Mutations call the repo directly; the parent's useLiveQuery picks up the
// IndexedDB changes and re-renders automatically — no callbacks needed.
// `readOnly` renders a plain card with no Edit/Delete — used by the fixed
// showcase (Jerry's Collection), whose games don't live in IndexedDB.
export function GameCard({
  game,
  readOnly = false,
}: {
  game: Game;
  readOnly?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function dismissNew() {
    setBusy(true);
    setError(null);
    try {
      await updateGame(game.id, { new_dismissed: true });
    } catch (e) {
      setError(`Couldn't update: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    setBusy(true);
    setError(null);
    try {
      await deleteGame(game.id);
      // Success unmounts this card (the live query drops the row).
    } catch (e) {
      setError(`Couldn't delete: ${(e as Error).message}`);
      setBusy(false);
    }
  }

  function closeDelete() {
    if (busy) return;
    setConfirmingDelete(false);
    setError(null);
  }

  return (
    <div className="card-sticker overflow-hidden flex flex-col">
      <div className="relative w-full aspect-square bg-cream overflow-hidden">
        <GameCover
          src={game.image_url}
          alt={game.title}
          className="absolute inset-0 w-full h-full"
        />
        <div className="absolute top-2 left-2 flex gap-1 z-10">
          <StatusBadge game={game} onDismissNew={readOnly ? undefined : dismissNew} />
        </div>
      </div>
      <div className="p-3 flex flex-col gap-2 flex-1">
        <h3 className="font-bold leading-tight line-clamp-2">{game.title}</h3>
        <div className="text-xs text-cocoa/70 flex flex-wrap gap-x-3 gap-y-1">
          <span>👥 {game.min_players ?? "?"}–{game.max_players ?? "?"}</span>
          <span>⏱ {game.playing_time ?? "?"}m</span>
          {game.weight != null && <span>🧠 {game.weight.toFixed(1)}</span>}
        </div>
        {error && !confirmingDelete && (
          <p className="text-xs text-berry font-bold" role="alert">
            {error}
          </p>
        )}
        {!readOnly && (
          <div className="flex gap-1 mt-auto flex-wrap">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="text-xs btn-sticker active:btn-sticker-active px-3 py-1 bg-mint"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              disabled={busy}
              className="text-xs btn-sticker active:btn-sticker-active px-3 py-1 bg-berry"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {/* Overlays so the collection grid never reflows when a card opens. */}
      {editing && (
        <Modal
          label={`Edit ${game.title}`}
          onClose={() => setEditing(false)}
          className="sm:max-w-md p-4"
        >
          <div className="flex items-center justify-between gap-3 mb-3">
            <h3 className="font-bold leading-tight line-clamp-1">
              Edit “{game.title}”
            </h3>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setEditing(false)}
              className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full text-cocoa/60 hover:bg-cocoa/10 active:bg-cocoa/20"
            >
              ✕
            </button>
          </div>
          <EditForm game={game} onSaved={() => setEditing(false)} />
        </Modal>
      )}

      {/* Styled confirm instead of the native confirm(), which looks out of
          place inside an installed PWA. */}
      {confirmingDelete && (
        <Modal
          label={`Delete ${game.title}`}
          onClose={closeDelete}
          className="sm:max-w-sm p-5 flex flex-col gap-4"
        >
          <h3 className="font-bold text-lg leading-tight">
            Delete “{game.title}”?
          </h3>
          <p className="text-sm text-cocoa/70">
            This removes it from your collection. You can’t undo this.
          </p>
          {error && (
            <p className="text-sm text-berry font-bold" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={closeDelete}
              disabled={busy}
              className="btn-sticker active:btn-sticker-active bg-white px-4 py-2 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              disabled={busy}
              className="btn-sticker active:btn-sticker-active bg-berry px-4 py-2 disabled:opacity-50"
            >
              {busy ? "Deleting…" : "Delete"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function EditForm({ game, onSaved }: { game: Game; onSaved: () => void }) {
  // Strings, like the add form: a blank field means "unknown" and stays null
  // instead of turning into a made-up number on save.
  const text = (n: number | null) => (n == null ? "" : String(n));
  const [title, setTitle] = useState(game.title);
  const [imageUrl, setImageUrl] = useState(game.image_url ?? "");
  const [minPlayers, setMinPlayers] = useState(text(game.min_players));
  const [maxPlayers, setMaxPlayers] = useState(text(game.max_players));
  const [playingTime, setPlayingTime] = useState(text(game.playing_time));
  const [weight, setWeight] = useState(text(game.weight));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    const parsed = parseGameFields({ minPlayers, maxPlayers, playingTime, weight });
    if ("error" in parsed) {
      setError(parsed.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateGame(game.id, {
        title: title.trim(),
        image_url: imageUrl.trim() || null,
        ...parsed.values,
      });
      onSaved();
    } catch (e) {
      setError(`Couldn't save: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  const inputClass = "rounded-lg border-2 border-cocoa/40 px-2 py-2 bg-white";
  const numberField = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    extra: { step?: number; max?: number } = {},
  ) => (
    <label className="flex flex-col gap-1">
      <span className="font-bold">{label}</span>
      <input
        type="number"
        min={1}
        {...extra}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
        autoComplete="off"
      />
    </label>
  );

  return (
    <div className="flex flex-col gap-3 text-sm">
      <label className="flex flex-col gap-1">
        <span className="font-bold">Title</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputClass}
          autoComplete="off"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-bold">Image URL</span>
        <input
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          placeholder="https://…"
          className={inputClass}
          autoComplete="off"
        />
      </label>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {numberField("Min", minPlayers, setMinPlayers)}
        {numberField("Max", maxPlayers, setMaxPlayers)}
        {numberField("Time (m)", playingTime, setPlayingTime)}
        {numberField("Weight", weight, setWeight, { step: 0.1, max: 5 })}
      </div>
      {error && (
        <p className="text-berry font-bold" role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={save}
        disabled={saving}
        className="btn-sticker active:btn-sticker-active bg-tangerine self-end"
      >
        {saving ? "Saving…" : "Save"}
      </button>
    </div>
  );
}

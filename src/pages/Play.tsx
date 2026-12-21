import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { PageHeader } from "@/components/PageHeader";
import { GameCover } from "@/components/GameCover";
import { StatusBadge } from "@/components/StatusBadge";
import { WeightStepper } from "@/components/WeightStepper";
import { Wheel, type WheelSlot } from "@/components/Wheel";
import { listGames } from "@/lib/repo";
import { JERRY_GAMES } from "@/data/jerryCollection";
import { defaultWeightFor, type AllowedWeight } from "@/lib/weight";
import { fitsPlayers, fitsTime } from "@/lib/filter";
import type { Game } from "@/lib/types";

type Step = "source" | "filter" | "select" | "spin" | "result";
type Source = "jerry" | "mine";

const STEPS: Step[] = ["source", "filter", "select", "spin", "result"];

export function Play() {
  const myGames = useLiveQuery(() => listGames(), []);
  const [step, setStep] = useState<Step>("source");
  const [source, setSource] = useState<Source | null>(null);
  const [players, setPlayers] = useState(4);
  const [time, setTime] = useState(60);
  const [slots, setSlots] = useState<Map<number, AllowedWeight>>(new Map());
  const [winner, setWinner] = useState<Game | null>(null);

  // The wheel draws from one source at a time — the family showcase (fixed) or
  // the visitor's own collection (IndexedDB) — chosen on the first step.
  const games: Game[] = source === "jerry" ? JERRY_GAMES : myGames ?? [];

  const candidates: Game[] = games.filter(
    (g) => fitsPlayers(g, players) && fitsTime(g, time),
  );

  // Only games that still match the current filters go on the wheel. A pick
  // made under earlier filters stays in `slots` (so it comes back if the
  // filters are relaxed again) but is neither shown, counted nor spun.
  const wheelSlots: WheelSlot[] = Array.from(slots.entries())
    .map(([id, weight]) => {
      const game = candidates.find((g) => g.id === id);
      return game ? { game, weight } : null;
    })
    .filter((x): x is WheelSlot => x !== null);

  function pickSource(s: Source) {
    setSource(s);
    setSlots(new Map());
    setStep("filter");
  }

  function reset() {
    setSlots(new Map());
    setWinner(null);
    setSource(null);
    setStep("source");
  }

  function handleWinner(g: Game) {
    setWinner(g);
    setStep("result");
  }

  return (
    <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-8">
      {/* Persistent live region (survives step changes) so screen readers hear
          the wheel result, which is otherwise conveyed only visually. */}
      <p className="sr-only" role="status" aria-live="polite">
        {step === "result" && winner ? `Tonight you'll play ${winner.title}` : ""}
      </p>
      <PageHeader
        title={
          step === "source"
            ? "Whose games?"
            : step === "filter"
              ? "Set conditions"
              : step === "select"
                ? "Pick candidates"
                : step === "spin"
                  ? "Wheel of fate"
                  : "And the winner is…"
        }
        subtitle={`Step ${STEPS.indexOf(step) + 1} / ${STEPS.length}`}
      />

      {step === "source" && (
        <SourceView
          jerryCount={JERRY_GAMES.length}
          myCount={myGames?.length ?? 0}
          onPick={pickSource}
        />
      )}

      {step === "filter" && (
        <FilterView
          players={players}
          time={time}
          onPlayers={setPlayers}
          onTime={setTime}
          onBack={() => setStep("source")}
          onNext={() => setStep("select")}
        />
      )}

      {step === "select" && (
        <SelectView
          candidates={candidates}
          slots={slots}
          selectedCount={wheelSlots.length}
          onChange={setSlots}
          onBack={() => setStep("filter")}
          onNext={() => setStep("spin")}
        />
      )}

      {step === "spin" && (
        <div className="flex flex-col items-center gap-6">
          <Wheel slots={wheelSlots} onResult={handleWinner} />
          <button
            type="button"
            onClick={() => setStep("select")}
            className="text-sm text-cocoa/60 underline"
          >
            ← Back to selection
          </button>
        </div>
      )}

      {step === "result" && winner && (
        <ResultView
          game={winner}
          onSpinAgain={() => {
            setWinner(null);
            setStep("spin");
          }}
          onReset={reset}
        />
      )}
    </main>
  );
}

function SourceView({
  jerryCount,
  myCount,
  onPick,
}: {
  jerryCount: number;
  myCount: number;
  onPick: (s: Source) => void;
}) {
  return (
    <section className="max-w-md mx-auto flex flex-col gap-4">
      <p className="text-cocoa/70 text-center">
        Which shelf should the wheel pick from?
      </p>
      <button
        type="button"
        onClick={() => onPick("jerry")}
        className="card-sticker p-6 flex items-center gap-4 text-left hover:-translate-y-0.5 transition-transform"
      >
        <span className="text-4xl" aria-hidden>
          🏡
        </span>
        <span className="flex-1">
          <span className="block font-extrabold text-lg">Jerry&apos;s Collection</span>
          <span className="block text-sm text-cocoa/60">
            Our family&apos;s games · {jerryCount}
          </span>
        </span>
        <span aria-hidden>→</span>
      </button>
      <button
        type="button"
        onClick={() => onPick("mine")}
        disabled={myCount === 0}
        className="card-sticker p-6 flex items-center gap-4 text-left hover:-translate-y-0.5 transition-transform disabled:opacity-50 disabled:hover:translate-y-0"
      >
        <span className="text-4xl" aria-hidden>
          📦
        </span>
        <span className="flex-1">
          <span className="block font-extrabold text-lg">My Collection</span>
          <span className="block text-sm text-cocoa/60">
            {myCount === 0
              ? "Empty — add games first"
              : `Games you added · ${myCount}`}
          </span>
        </span>
        <span aria-hidden>→</span>
      </button>
    </section>
  );
}

function FilterView({
  players,
  time,
  onPlayers,
  onTime,
  onBack,
  onNext,
}: {
  players: number;
  time: number;
  onPlayers: (v: number) => void;
  onTime: (v: number) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <section className="card-sticker p-8 max-w-md mx-auto flex flex-col gap-6">
      <NumberRow
        label="🧑‍🤝‍🧑 Players"
        name="players"
        value={players}
        min={1}
        step={1}
        onChange={onPlayers}
      />
      <NumberRow
        label="⏱ Time available (min)"
        name="minutes"
        value={time}
        min={5}
        step={5}
        onChange={onTime}
      />
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="btn-sticker active:btn-sticker-active bg-white"
        >
          <span aria-hidden>←</span> Source
        </button>
        <button
          type="button"
          onClick={onNext}
          className="btn-sticker active:btn-sticker-active bg-tangerine text-lg"
        >
          See candidates →
        </button>
      </div>
    </section>
  );
}

function NumberRow({
  label,
  name,
  value,
  min,
  step,
  onChange,
}: {
  label: string;
  name: string; // plain words for screen readers (label has an emoji)
  value: number;
  min: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <p className="font-bold mb-2">{label}</p>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - step))}
          aria-label={`Fewer ${name}`}
          className="btn-sticker active:btn-sticker-active bg-berry w-12 h-12 p-0"
        >
          <span aria-hidden>–</span>
        </button>
        <div className="text-3xl font-bold w-20 text-center" aria-live="polite">
          {value}
        </div>
        <button
          type="button"
          onClick={() => onChange(value + step)}
          aria-label={`More ${name}`}
          className="btn-sticker active:btn-sticker-active bg-mint w-12 h-12 p-0"
        >
          <span aria-hidden>+</span>
        </button>
      </div>
    </div>
  );
}

function SelectView({
  candidates,
  slots,
  selectedCount,
  onChange,
  onBack,
  onNext,
}: {
  candidates: Game[];
  slots: Map<number, AllowedWeight>;
  selectedCount: number;
  onChange: (next: Map<number, AllowedWeight>) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  if (candidates.length === 0) {
    return (
      <div className="text-center py-16 flex flex-col items-center gap-4">
        <p className="text-2xl">🥲 No games match</p>
        <button
          type="button"
          onClick={onBack}
          className="btn-sticker active:btn-sticker-active bg-mint"
        >
          ← Adjust filters
        </button>
      </div>
    );
  }

  function toggle(game: Game) {
    const next = new Map(slots);
    if (next.has(game.id)) {
      next.delete(game.id);
    } else {
      next.set(game.id, defaultWeightFor(game));
    }
    onChange(next);
  }

  function setWeight(id: number, w: AllowedWeight) {
    const next = new Map(slots);
    next.set(id, w);
    onChange(next);
  }

  return (
    <div className="pb-32">
      <p className="text-cocoa/70 mb-4">
        {candidates.length} games match. Tap a card to add it, then tweak its weight (chance).
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {candidates.map((g) => {
          const selected = slots.has(g.id);
          const weight = slots.get(g.id) ?? defaultWeightFor(g);
          return (
            // The whole card is the toggle target (not just the image). The
            // weight stepper stops propagation so tweaking it doesn't deselect.
            <div
              key={g.id}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              onClick={() => toggle(g)}
              onKeyDown={(e) => {
                // Keys pressed on the weight buttons inside bubble up here;
                // let those buttons handle them instead of toggling the card.
                if (e.target !== e.currentTarget) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  toggle(g);
                }
              }}
              className={`card-sticker overflow-hidden flex flex-col cursor-pointer transition ${
                selected ? "ring-4 ring-tangerine/70" : ""
              }`}
            >
              <div className="relative w-full aspect-square bg-cream overflow-hidden">
                <GameCover
                  src={g.image_url}
                  alt={g.title}
                  className="absolute inset-0 w-full h-full"
                />
                <div className="absolute top-2 left-2 flex gap-1 z-10">
                  <StatusBadge game={g} />
                </div>
                {selected && (
                  <div className="absolute top-2 right-2 z-10 bg-tangerine border-2 border-cocoa rounded-full w-9 h-9 flex items-center justify-center text-lg font-bold">
                    ✓
                  </div>
                )}
              </div>
              <div className="p-3 flex flex-col gap-2">
                <h3 className="font-bold leading-tight line-clamp-2">{g.title}</h3>
                <div className="text-xs text-cocoa/70 flex gap-2">
                  <span>👥 {g.min_players}–{g.max_players}</span>
                  <span>⏱ {g.playing_time}m</span>
                </div>
                {selected && (
                  <div onClick={(e) => e.stopPropagation()}>
                    <WeightStepper
                      value={weight}
                      onChange={(w) => setWeight(g.id, w)}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-paper/95 backdrop-blur border-t-2 border-cocoa p-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to filters"
          className="btn-sticker active:btn-sticker-active bg-white"
        >
          <span aria-hidden>←</span>
          <span className="hidden sm:inline"> Filters</span>
        </button>
        <span className="font-bold">{selectedCount} selected</span>
        <button
          type="button"
          onClick={onNext}
          disabled={selectedCount < 2}
          aria-label="To the wheel"
          className="btn-sticker active:btn-sticker-active bg-tangerine disabled:opacity-50"
        >
          <span className="hidden sm:inline">To the wheel </span>
          <span aria-hidden>→</span>
        </button>
      </div>
    </div>
  );
}

function ResultView({
  game,
  onSpinAgain,
  onReset,
}: {
  game: Game;
  onSpinAgain: () => void;
  onReset: () => void;
}) {
  return (
    <section className="flex flex-col items-center gap-6">
      <p className="text-2xl">🎉 Tonight you&apos;ll play…</p>
      <div className="card-sticker p-6 max-w-sm w-full flex flex-col items-center gap-4 animate-bounce-once">
        <div className="w-48 h-48 rounded-2xl overflow-hidden border-2 border-cocoa">
          <GameCover
            src={game.image_url}
            alt={game.title}
            className="w-full h-full"
          />
        </div>
        <h2 className="text-2xl font-extrabold text-center">{game.title}</h2>
        <div className="text-sm text-cocoa/70 flex gap-3">
          <span>👥 {game.min_players}–{game.max_players}</span>
          <span>⏱ {game.playing_time}m</span>
        </div>
      </div>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onSpinAgain}
          className="btn-sticker active:btn-sticker-active bg-lavender"
        >
          🔄 Spin again
        </button>
        <button
          type="button"
          onClick={onReset}
          className="btn-sticker active:btn-sticker-active bg-mint"
        >
          🧹 Reset
        </button>
      </div>
    </section>
  );
}

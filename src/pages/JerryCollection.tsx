import { Link } from "react-router";
import { CollectionView } from "@/components/CollectionView";
import { JERRY_GAMES } from "@/data/jerryCollection";

// A fixed, read-only showcase of the games our family owns. Same browsing UI as
// "My Collection", but the list is hardcoded (see src/data/jerryCollection.ts)
// and the cards have no Edit/Delete. Visitors still keep their own editable
// collection under /collection.
export function JerryCollection() {
  return (
    <CollectionView
      title="Jerry's Collection"
      games={JERRY_GAMES}
      readOnly
      intro={
        <div className="mb-4 text-sm text-cocoa/70 bg-cream/60 border-2 border-cocoa/30 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <span>🏡 The board games we have at home — browse what we own.</span>
          <Link
            to="/collection"
            className="font-bold underline whitespace-nowrap"
          >
            Build your own →
          </Link>
        </div>
      }
    />
  );
}

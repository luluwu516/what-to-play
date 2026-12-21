import { useEffect, useRef, type ReactNode } from "react";

// A modal built on the native <dialog>: showModal() moves focus inside, makes
// the page behind inert and gives screen readers the dialog role; Escape and a
// click on the backdrop both ask the parent to close. Render it only while
// open. Bottom sheet on phones, centered card on larger screens.
export function Modal({
  label,
  onClose,
  className = "",
  children,
}: {
  label: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      // Escape: let the parent decide (it may refuse while busy) instead of
      // the browser closing the dialog behind React's back.
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // The dialog fills the screen; a click that lands on it rather than on
      // the card inside is a click on the backdrop.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 open:flex items-end sm:items-center justify-center sm:p-4 backdrop:bg-cocoa/40"
    >
      <div
        className={`card-sticker w-full max-h-[90vh] overflow-auto rounded-b-none sm:rounded-3xl ${className}`}
      >
        {children}
      </div>
    </dialog>
  );
}

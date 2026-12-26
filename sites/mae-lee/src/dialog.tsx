import {
  useEffect,
  useRef,
  type ReactNode,
  type KeyboardEventHandler,
} from "react";
import { X } from "lucide-react";

export default function Dialog({
  title,
  dismiss,
  onKeyDown,
  close,
  children,
}: {
  title: string;
  dismiss: string;
  onKeyDown?: KeyboardEventHandler<HTMLDialogElement>;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onKeyDown={onKeyDown}
      onCancel={close}
      onClick={(e) => {
        if (e.target !== ref.current) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < box.left ||
          e.clientX > box.right ||
          e.clientY < box.top ||
          e.clientY > box.bottom
        )
          close();
      }}
    >
      <button className="dismiss" aria-label={dismiss} onClick={close}>
        <X size={21} />
      </button>
      {children}
    </dialog>
  );
}

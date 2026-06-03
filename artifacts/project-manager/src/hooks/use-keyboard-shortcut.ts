import { useEffect } from "react";

export function useKeyboardShortcut(
  key: string,
  callback: () => void,
  options: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean } = {}
) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isEditable =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;
      if (isEditable) return;

      const matchesKey = e.key.toLowerCase() === key.toLowerCase();
      const matchesCtrl = options.ctrlKey ? e.ctrlKey : !e.ctrlKey;
      const matchesMeta = options.metaKey ? e.metaKey : !e.metaKey;
      const matchesShift = options.shiftKey ? e.shiftKey : true;

      if (matchesKey && matchesCtrl && matchesMeta && matchesShift) {
        e.preventDefault();
        callback();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [key, callback, options.ctrlKey, options.metaKey, options.shiftKey]);
}

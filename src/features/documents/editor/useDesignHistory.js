import { useCallback, useRef, useState } from 'react';

const LIMIT = 100;
const GROUP_MS = 600;

/**
 * Design state with undo/redo.
 *
 * Rapid changes (typing a number, dragging a colour picker) are grouped into
 * one undo step. Pointer gestures (drag, resize) call begin()/end() so the
 * whole gesture is one step however long it takes.
 */
export default function useDesignHistory(initial) {
  const [state, setState] = useState({ past: [], present: initial, future: [], version: 0 });
  const groupTimer = useRef(null);
  const grouping = useRef(false);
  const inGesture = useRef(false);

  const set = useCallback((updater) => {
    setState((s) => {
      const next = typeof updater === 'function' ? updater(s.present) : updater;
      if (next === s.present) return s;
      const startStep = !grouping.current && !inGesture.current;
      return {
        past: startStep ? [...s.past, s.present].slice(-LIMIT) : s.past,
        present: next,
        future: [],
        version: s.version + 1,
      };
    });
    if (!inGesture.current) {
      grouping.current = true;
      clearTimeout(groupTimer.current);
      groupTimer.current = setTimeout(() => {
        grouping.current = false;
      }, GROUP_MS);
    }
  }, []);

  /** Start a gesture: the first change records one undo step for all of it. */
  const begin = useCallback(() => {
    clearTimeout(groupTimer.current);
    grouping.current = false;
    setState((s) => ({ ...s, past: [...s.past, s.present].slice(-LIMIT), future: [] }));
    inGesture.current = true;
  }, []);

  /** End a gesture. Drops the undo step again if nothing actually changed. */
  const end = useCallback(() => {
    if (!inGesture.current) return;
    inGesture.current = false;
    setState((s) => (s.past.length && s.past[s.past.length - 1] === s.present ? { ...s, past: s.past.slice(0, -1) } : s));
  }, []);

  const undo = useCallback(() => {
    grouping.current = false;
    setState((s) => {
      if (!s.past.length) return s;
      const prev = s.past[s.past.length - 1];
      return { past: s.past.slice(0, -1), present: prev, future: [s.present, ...s.future], version: s.version + 1 };
    });
  }, []);

  const redo = useCallback(() => {
    grouping.current = false;
    setState((s) => {
      if (!s.future.length) return s;
      const [next, ...rest] = s.future;
      return { past: [...s.past, s.present], present: next, future: rest, version: s.version + 1 };
    });
  }, []);

  /** Replace everything (e.g. after loading) without an undo step. */
  const reset = useCallback((design) => {
    setState({ past: [], present: design, future: [], version: 0 });
  }, []);

  return {
    design: state.present,
    version: state.version,
    set,
    begin,
    end,
    undo,
    redo,
    reset,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}

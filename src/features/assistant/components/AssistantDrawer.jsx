import React, { useEffect } from 'react';
import useAssistantStore from '../../../store/useAssistantStore';
import AssistantPanel from './AssistantPanel';

export default function AssistantDrawer() {
  const { isOpen, close } = useAssistantStore();

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, close]);

  if (!isOpen) return null;

  return (
    <aside
      aria-label="Ask Dashflow AI Sidebar"
      className="fixed top-14 right-0 bottom-0 z-40 w-full sm:w-[420px] border-l border-border bg-card shadow-2xl flex flex-col"
    >
      <AssistantPanel compact onClose={close} />
    </aside>
  );
}

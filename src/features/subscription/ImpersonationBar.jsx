import React from 'react';
import { LogOut } from 'lucide-react';
import useAuthStore from '../../store/useAuthStore';

/** Shown in the header while a platform admin is signed in as someone else. */
const ImpersonationBar = () => {
  const { user, stopImpersonating } = useAuthStore();
  if (typeof window === 'undefined' || !sessionStorage.getItem('impersonator')) return null;
  return (
    <button
      onClick={stopImpersonating}
      className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium bg-primary/10 text-primary hover:bg-primary/15 transition-colors whitespace-nowrap"
      title={`Signed in as ${user?.email}. Return to your admin account.`}
    >
      <LogOut size={13} />
      <span className="hidden md:inline">Viewing as {user?.firstName || user?.email} ·</span> Return to admin
    </button>
  );
};

export default ImpersonationBar;

import { Bot } from 'lucide-react';
import type { UserRef } from '../api/types';

export function UserIdentity({ user }: { user: UserRef }) {
  if (!user.isAgent) return <span>{user.name}</span>;
  return (
    <span
      className="inline-flex items-center gap-1.5 align-middle"
      aria-label="🤖 Agente IA · IA"
    >
      <Bot aria-hidden="true" size={15} strokeWidth={2.25} />
      <span>Agente IA</span>
      <span className="rounded-full border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-violet-800 dark:border-violet-700 dark:bg-violet-900 dark:text-violet-100">
        IA
      </span>
    </span>
  );
}

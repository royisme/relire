/**
 * The sidebar from `md` up: a 56px icon rail, or from `lg` an expanded 240px column that can be
 * collapsed to the rail by a button floating on its right edge. It sits in the page flow beside the content, so it never covers text.
 * The tree itself is NavTree; whether it is expanded is hooks/useSidebar.
 */
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Route } from '../../utils/routes';
import { NavTree } from './NavTree';

interface SidebarProps {
  route: Route;
  dueCount: number;
  /** Expanded (icon + label) or a rail. Below `lg` it is always a rail and cannot be toggled. */
  expanded: boolean;
  onToggle?: () => void;
}

export function Sidebar({ route, dueCount, expanded, onToggle }: SidebarProps) {
  const { t } = useTranslation();
  const label = expanded ? t('nav.collapse') : t('nav.expand');
  return (
    <div className={`sticky top-14 z-20 h-[calc(100dvh-3.5rem)] shrink-0 ${expanded ? 'w-60' : 'w-14'}`}>
      <aside
        data-sidebar={expanded ? 'expanded' : 'rail'}
        className="flex h-full flex-col overflow-y-auto border-r border-ink-200 bg-ink-100"
      >
        <NavTree route={route} dueCount={dueCount} rail={!expanded} />
      </aside>
      {onToggle && (
        <button
          type="button"
          aria-label={label}
          title={label}
          onClick={onToggle}
          className={[
            'absolute -right-3 top-1/2 -translate-y-1/2 flex size-6 items-center justify-center rounded-full',
            'border border-ink-200 bg-ink-50 text-ink-600 hover:text-ink-900',
            'focus-visible:outline-2 focus-visible:outline-offset-2',
          ].join(' ')}
        >
          {expanded ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
      )}
    </div>
  );
}

import type { ProjectStatus } from '../data/projects'

const colors: Record<ProjectStatus, string> = {
  Live: '#34d399',
  Beta: '#fbbf24',
  'In Progress': '#60a5fa',
}

export function StatusDot({ status }: { status: ProjectStatus }) {
  const c = colors[status]
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-white/85 ring-1 ring-white/10 backdrop-blur">
      <span className="relative flex h-1.5 w-1.5">
        {status === 'Live' && <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-70" style={{ background: c }} />}
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full" style={{ background: c, boxShadow: `0 0 8px ${c}` }} />
      </span>
      {status}
    </span>
  )
}

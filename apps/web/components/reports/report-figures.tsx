export interface ReportFigure {
  label: string;
  value: string;
}

// Single figures with their names, side by side where there is room.
export function ReportFigures({ figures }: { figures: readonly ReportFigure[] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:gap-x-8">
      {figures.map(({ label, value }) => (
        <div key={label} className="min-w-0">
          <dt className="text-sm text-slate-500">{label}</dt>
          <dd className="font-medium tabular-nums break-words text-slate-900">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

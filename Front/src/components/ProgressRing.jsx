/* eslint-disable react/prop-types */
export default function ProgressRing({ value, label }) {
  const number = Number(value);
  const progress = Number.isFinite(number) ? Math.round(Math.max(0, Math.min(100, number))) : 0;

  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuenow={progress}
      title={`${label}: ${progress}%`}
      className="relative inline-grid size-9 shrink-0 place-items-center text-[9px] font-bold tabular-nums text-gray-900"
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-full [mask-image:radial-gradient(transparent_54%,black_56%)]"
        style={{ background: `conic-gradient(#daa520 ${progress}%, #d5d7db 0)` }}
      />
      <span aria-hidden="true">{progress}%</span>
    </span>
  );
}

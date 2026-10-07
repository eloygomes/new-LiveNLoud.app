import {
  FaCalendarAlt,
  FaDrum,
  FaGuitar,
  FaHeadphones,
  FaMicrophone,
  FaMusic,
  FaPlay,
  FaUsers,
} from "react-icons/fa";

export const EVENT_ICON_OPTIONS = [
  { value: "calendar", label: "Calendar", Icon: FaCalendarAlt },
  { value: "metronome", label: "Practice", Icon: FaPlay },
  { value: "music", label: "Music", Icon: FaMusic },
  { value: "guitar", label: "Guitar", Icon: FaGuitar },
  { value: "drums", label: "Drums", Icon: FaDrum },
  { value: "microphone", label: "Show", Icon: FaMicrophone },
  { value: "headphones", label: "Recording", Icon: FaHeadphones },
  { value: "users", label: "Rehearsal", Icon: FaUsers },
];

export const EVENT_COLOR_OPTIONS = [
  "#daa520",
  "#0ea5e9",
  "#10b981",
  "#f43f5e",
  "#8b5cf6",
  "#f97316",
  "#111827",
];

export function getDefaultEventIcon(eventType) {
  if (eventType === "training") return "metronome";
  if (eventType === "song_added") return "music";
  if (eventType === "friend_added") return "users";
  return "calendar";
}

export function getEventAppearance(event = {}) {
  const requestedIcon = event.metadata?.icon || getDefaultEventIcon(event.eventType);
  const requestedColor = event.metadata?.iconColor;
  return {
    icon: EVENT_ICON_OPTIONS.some((option) => option.value === requestedIcon)
      ? requestedIcon
      : getDefaultEventIcon(event.eventType),
    color:
      typeof requestedColor === "string" && /^#[0-9a-f]{6}$/i.test(requestedColor)
        ? requestedColor
        : "#0ea5e9",
  };
}

export function EventIcon({ icon, color, size = 14, className = "", title }) {
  const option =
    EVENT_ICON_OPTIONS.find((candidate) => candidate.value === icon) ||
    EVENT_ICON_OPTIONS[0];
  const Icon = option.Icon;

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ color }}
      title={title}
      aria-hidden={title ? undefined : "true"}
      aria-label={title}
    >
      <Icon size={size} />
    </span>
  );
}

export default function EventAppearancePicker({
  icon,
  color,
  onIconChange,
  onColorChange,
  disabled = false,
}) {
  return (
    <fieldset className="rounded-2xl border border-black/10 bg-white/70 p-4" disabled={disabled}>
      <legend className="px-1 text-xs font-bold uppercase tracking-[0.12em] text-gray-600">
        Icon and color
      </legend>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-8" aria-label="Event icon">
        {EVENT_ICON_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-label={option.label}
            aria-pressed={icon === option.value}
            onClick={() => onIconChange(option.value)}
            className={`flex min-h-12 items-center justify-center rounded-xl border transition ${
              icon === option.value
                ? "border-black bg-black shadow-md"
                : "border-black/10 bg-white hover:border-black/30"
            }`}
          >
            <EventIcon icon={option.value} color={icon === option.value ? color : "#4b5563"} size={17} />
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Event icon color">
        {EVENT_COLOR_OPTIONS.map((optionColor) => (
          <button
            key={optionColor}
            type="button"
            aria-label={`Use color ${optionColor}`}
            aria-pressed={color.toLowerCase() === optionColor}
            onClick={() => onColorChange(optionColor)}
            className={`h-9 w-9 rounded-full border-2 transition ${
              color.toLowerCase() === optionColor
                ? "scale-110 border-black shadow-md"
                : "border-white shadow-sm"
            }`}
            style={{ backgroundColor: optionColor }}
          />
        ))}
        <label className="ml-auto flex min-h-10 items-center gap-2 rounded-xl bg-white px-3 text-xs font-bold text-gray-600 shadow-sm">
          Custom
          <input
            type="color"
            value={color}
            onChange={(event) => onColorChange(event.target.value)}
            aria-label="Custom event icon color"
            className="h-7 w-9 cursor-pointer border-0 bg-transparent p-0"
          />
        </label>
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-gray-500">
        Preview
        <EventIcon icon={icon} color={color} size={20} />
      </div>
    </fieldset>
  );
}

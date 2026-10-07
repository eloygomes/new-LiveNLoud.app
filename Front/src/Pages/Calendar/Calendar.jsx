import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FaPlus } from "react-icons/fa";
import EventModal from "./EventModal";
import {
  createCalendarEvent,
  deleteCalendarEvent,
  fetchCalendarEvent,
  fetchCalendarEvents,
  fetchCurrentUserProfile,
  respondToCalendarEvent,
  updateCalendarEvent,
} from "../../Tools/Controllers";
import {
  formatDisplayDate,
  formatDisplayDateTime,
  formatDisplayTime,
} from "../../Tools/dateFormat";
import { useCompactAppLayout } from "../../Tools/responsiveLayout";
import TabletToolShell from "../../components/TabletToolShell";
import { EventIcon, getEventAppearance } from "./EventAppearancePicker";

const VIEW_OPTIONS = ["month", "week", "year"];
const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function startOfWeek(date) {
  return addDays(date, -date.getDay());
}

function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function endOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

function sameDay(left, right) {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

function sameMonth(left, right) {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth()
  );
}

function formatDayKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatReadableDate(value) {
  return formatDisplayDateTime(value);
}

function formatCompactDate(value) {
  return formatDisplayDateTime(value);
}

function toLowercaseEmail(email) {
  return String(email || "")
    .trim()
    .toLowerCase();
}

function CalendarEventIcon({ event, size = 14, className = "", title }) {
  const appearance = getEventAppearance(event);
  return (
    <EventIcon
      icon={appearance.icon}
      color={appearance.color}
      size={size}
      className={className}
      title={title}
    />
  );
}

function buildMonthDays(viewDate) {
  const first = startOfMonth(viewDate);
  const last = endOfMonth(viewDate);
  const calendarStart = addDays(first, -first.getDay());
  const calendarEnd = addDays(last, 6 - last.getDay());
  const days = [];

  for (
    let cursor = new Date(calendarStart);
    cursor <= calendarEnd;
    cursor = addDays(cursor, 1)
  ) {
    days.push(new Date(cursor));
  }

  return days;
}

function buildWeekDays(viewDate) {
  const first = startOfWeek(viewDate);
  return Array.from({ length: 7 }, (_, index) => addDays(first, index));
}

function groupEventsByDay(events) {
  return events.reduce((accumulator, event) => {
    const key = formatDayKey(new Date(event.startsAt));
    accumulator[key] = accumulator[key] || [];
    accumulator[key].push(event);
    return accumulator;
  }, {});
}

function formatTime(value) {
  return formatDisplayTime(value);
}

function formatDurationMs(value) {
  const milliseconds = Math.max(0, Number(value) || 0);
  const minutes = Math.floor(milliseconds / 60000);
  const seconds = Math.floor((milliseconds % 60000) / 1000);
  const hundredths = Math.floor((milliseconds % 1000) / 10);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}:${String(hundredths).padStart(2, "0")}`;
}

function getEventTypeLabel(eventType) {
  return {
    training: "Training",
    song_added: "New song",
    friend_added: "Friendship",
  }[eventType] || "Event";
}

function getWeekLabel(viewDate) {
  const first = startOfWeek(viewDate);
  const last = addDays(first, 6);

  return `${formatDisplayDate(first)} - ${formatDisplayDate(last)}`;
}

function getYearMonths(viewDate) {
  return Array.from(
    { length: 12 },
    (_, index) => new Date(viewDate.getFullYear(), index, 1),
  );
}

function getMiniMonthGrid(monthDate) {
  const first = startOfMonth(monthDate);
  const last = endOfMonth(monthDate);
  const calendarStart = addDays(first, -first.getDay());
  const calendarEnd = addDays(last, 6 - last.getDay());
  const days = [];

  for (
    let cursor = new Date(calendarStart);
    cursor <= calendarEnd;
    cursor = addDays(cursor, 1)
  ) {
    days.push(new Date(cursor));
  }

  return days;
}

function InviteResponseModal({
  open,
  event,
  loading,
  error,
  onClose,
  onRespond,
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[10030] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-[28px] bg-gradient-to-br from-gray-100 to-gray-200 p-6 shadow-xl"
        onClick={(eventClick) => eventClick.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold uppercase">Event Invitation</h2>
            <p className="text-sm text-gray-600 mt-1">
              Choose if you want this event added to your calendar.
            </p>
          </div>
          <button
            type="button"
            className="text-3xl text-gray-500"
            onClick={onClose}
            aria-label="Close"
          >
            &times;
          </button>
        </div>

        {loading ? <p className="mt-6 text-sm">Loading invitation...</p> : null}
        {error ? <p className="mt-6 text-sm text-red-600">{error}</p> : null}
        {event ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-2xl bg-white px-5 py-4">
              <div className="text-xl font-bold">{event.title}</div>
              <div className="text-sm text-gray-500 mt-2">
                Created by @{event.ownerUsername}
              </div>
            </div>
            <div className="rounded-2xl bg-white px-5 py-4 text-sm">
              <div className="font-bold uppercase text-[11px] text-gray-500">
                Date and Time
              </div>
              <div className="mt-2">{formatReadableDate(event.startsAt)}</div>
            </div>
            <div className="rounded-2xl bg-white px-5 py-4 text-sm">
              <div className="font-bold uppercase text-[11px] text-gray-500">
                Description
              </div>
              <div className="mt-2 whitespace-pre-wrap">
                {event.description || "No description."}
              </div>
            </div>
            <div className="rounded-2xl bg-white px-5 py-4 text-sm break-all">
              <div className="font-bold uppercase text-[11px] text-gray-500">
                Invited Emails
              </div>
              <div className="mt-2">
                {[
                  ...(event.pendingInvitedUsers || []),
                  ...(event.invitedUsers || []),
                ]
                  .map((user) => user.email)
                  .join(", ") || "No guests."}
              </div>
            </div>
          </div>
        ) : null}

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            className="neuphormism-b-btn px-4 py-3 text-xs font-bold uppercase"
            onClick={() => onRespond("declined")}
            disabled={loading || !event}
          >
            Decline
          </button>
          <button
            type="button"
            className="neuphormism-b-btn-gold px-4 py-3 text-xs font-bold uppercase"
            onClick={() => onRespond("accepted")}
            disabled={loading || !event}
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Calendar() {
  const isCompactLayout = useCompactAppLayout();
  const isTabletLayout =
    isCompactLayout &&
    typeof window !== "undefined" &&
    window.innerWidth >= 768;
  const isTouchLayout = isCompactLayout && !isTabletLayout;
  const usesEditorialShell = !isTouchLayout;
  const longPressTimerRef = useRef(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [profile, setProfile] = useState(null);
  const [events, setEvents] = useState([]);
  const [viewMode, setViewMode] = useState("month");
  const [viewDate, setViewDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [modalForceEdit, setModalForceEdit] = useState(false);
  const [newEventDate, setNewEventDate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [readOnlyMessage, setReadOnlyMessage] = useState("");
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteEvent, setInviteEvent] = useState(null);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState("");

  const resetEventModalState = () => {
    setModalOpen(false);
    setEditingEvent(null);
    setModalForceEdit(false);
    setNewEventDate(null);
    setReadOnlyMessage("");
  };

  const resetInviteModalState = () => {
    setInviteModalOpen(false);
    setInviteEvent(null);
    setInviteError("");
  };

  const loadCalendar = async () => {
    setLoading(true);
    setError("");

    try {
      const [me, nextEvents] = await Promise.all([
        fetchCurrentUserProfile(),
        fetchCalendarEvents(),
      ]);
      setProfile(me);
      setEvents(nextEvents);
    } catch (loadError) {
      setError(
        loadError?.response?.data?.message ||
          loadError?.message ||
          "Failed to load calendar.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCalendar();
  }, []);

  const eventsByDay = useMemo(() => groupEventsByDay(events), [events]);
  const monthDays = useMemo(() => buildMonthDays(viewDate), [viewDate]);
  const weekDays = useMemo(() => buildWeekDays(viewDate), [viewDate]);
  const yearMonths = useMemo(() => getYearMonths(viewDate), [viewDate]);

  const selectedEvents = useMemo(() => {
    const key = formatDayKey(selectedDay);
    return (eventsByDay[key] || []).sort(
      (left, right) => new Date(left.startsAt) - new Date(right.startsAt),
    );
  }, [eventsByDay, selectedDay]);

  const upcomingEvents = useMemo(
    () =>
      [...events]
        .sort(
          (left, right) => new Date(left.startsAt) - new Date(right.startsAt),
        )
        .slice(0, 8),
    [events],
  );

  const canEditEvent = (event) => {
    if (!event || !profile?.email) return false;
    if (event.ownerEmail === profile.email) return true;

    return (
      Boolean(event.allowGuestEdit) &&
      Array.isArray(event.invitedUsers) &&
      event.invitedUsers.some((user) => user.email === profile.email)
    );
  };

  const saveEvent = async (payload) => {
    let savedEvent;
    if (editingEvent?._id) {
      savedEvent = await updateCalendarEvent(editingEvent._id, payload);
    } else {
      savedEvent = await createCalendarEvent(payload);
    }

    const requestedIcon = payload.metadata?.icon;
    const requestedColor = payload.metadata?.iconColor;
    if (
      requestedIcon &&
      (savedEvent?.metadata?.icon !== requestedIcon ||
        savedEvent?.metadata?.iconColor !== requestedColor)
    ) {
      throw new Error(
        "The server did not save the selected icon and color. Please try again after the API update is active.",
      );
    }

    setModalOpen(false);
    resetEventModalState();
    await loadCalendar();
  };

  const removeEvent = async (event) => {
    await deleteCalendarEvent(event._id);
    resetEventModalState();
    await loadCalendar();
  };

  const openEventEditor = (event) => {
    setEditingEvent(event);
    setSelectedDay(new Date(event.startsAt));
    setModalForceEdit(true);
    setNewEventDate(null);
    setReadOnlyMessage(
      canEditEvent(event)
        ? ""
        : "You can view this event, but only the owner or allowed guests can edit it.",
    );
    setModalOpen(true);
  };

  const openNewEventModal = (date) => {
    setEditingEvent(null);
    setModalForceEdit(true);
    setNewEventDate(date ? new Date(date) : new Date());
    setReadOnlyMessage("");
    setModalOpen(true);
  };

  const movePeriod = (direction) => {
    if (viewMode === "week") {
      setViewDate((current) => addDays(current, direction * 7));
      return;
    }

    if (viewMode === "year") {
      setViewDate(
        (current) =>
          new Date(current.getFullYear() + direction, current.getMonth(), 1),
      );
      return;
    }

    setViewDate(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + direction, 1),
    );
  };

  const currentLabel =
    viewMode === "week"
      ? getWeekLabel(viewDate)
      : viewMode === "year"
        ? String(viewDate.getFullYear())
        : formatDisplayDate(viewDate);
  const mobileCurrentLabel =
    isTouchLayout && viewMode === "month"
      ? viewDate.toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
        })
      : currentLabel;

  const clearDayLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const startDayLongPress = (day, dayEvents) => {
    clearDayLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      if (dayEvents[0]) {
        openEventEditor(dayEvents[0]);
      } else {
        openNewEventModal(day);
      }
      longPressTimerRef.current = null;
    }, 550);
  };

  useEffect(() => clearDayLongPress, []);

  useEffect(() => {
    const inviteEventId = searchParams.get("inviteEvent");
    const detailEventId = searchParams.get("event");
    if (!inviteEventId && !detailEventId) return;

    let cancelled = false;

    const loadInviteEvent = async () => {
      setInviteModalOpen(true);
      setInviteLoading(true);
      setInviteError("");

      try {
        const data = await fetchCalendarEvent(inviteEventId);
        if (!cancelled) {
          setInviteEvent(data);
          setViewDate(new Date(data.startsAt));
          setSelectedDay(new Date(data.startsAt));
        }
      } catch (inviteLoadError) {
        if (!cancelled) {
          setInviteError(
            inviteLoadError?.response?.data?.message ||
              inviteLoadError?.message ||
              "Failed to load invitation.",
          );
        }
      } finally {
        if (!cancelled) {
          setInviteLoading(false);
        }
      }
    };

    const loadDetailEvent = async () => {
      resetInviteModalState();
      setInviteLoading(false);
      setInviteError("");

      try {
        const data = await fetchCalendarEvent(detailEventId);
        if (!cancelled) {
          setEditingEvent(data);
          setViewDate(new Date(data.startsAt));
          setSelectedDay(new Date(data.startsAt));
          setModalForceEdit(false);
          setNewEventDate(null);
          setReadOnlyMessage(
            canEditEvent(data)
              ? ""
              : "You can view this event, but only the owner or allowed guests can edit it.",
          );
          setModalOpen(true);
        }
      } catch (detailLoadError) {
        if (!cancelled) {
          setError(
            detailLoadError?.response?.data?.message ||
              detailLoadError?.message ||
              "Failed to load event details.",
          );
        }
      } finally {
        if (!cancelled) {
          setSearchParams((current) => {
            const next = new URLSearchParams(current);
            next.delete("event");
            return next;
          });
        }
      }
    };

    if (inviteEventId) {
      loadInviteEvent();
    } else if (detailEventId) {
      loadDetailEvent();
    }

    return () => {
      cancelled = true;
    };
  }, [searchParams, profile]);

  useEffect(() => {
    const handleCloseAllModals = () => {
      resetEventModalState();
      resetInviteModalState();
    };

    window.addEventListener("close-all-modals", handleCloseAllModals);
    return () =>
      window.removeEventListener("close-all-modals", handleCloseAllModals);
  }, []);

  const closeInviteModal = () => {
    resetInviteModalState();
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("inviteEvent");
      return next;
    });
  };

  const handleInviteResponse = async (status) => {
    if (!inviteEvent?._id) return;

    setInviteLoading(true);
    setInviteError("");

    try {
      await respondToCalendarEvent(inviteEvent._id, status);
      closeInviteModal();
      await loadCalendar();
    } catch (respondError) {
      setInviteError(
        respondError?.response?.data?.message ||
          respondError?.message ||
          "Failed to respond to event invitation.",
      );
    } finally {
      setInviteLoading(false);
    }
  };

  const CalendarRoot = usesEditorialShell ? TabletToolShell : "div";
  const calendarRootProps = usesEditorialShell
    ? {
        eyebrow: "Schedule & coordinate",
        title: "Give every rehearsal a clear place in the week.",
        description:
          "Plan practice, shows and shared sessions in one workspace. Select a day to review commitments, invite collaborators and keep the next musical milestone visible.",
        artIndex: 4,
        artLabel: "Calendar planning illustration",
        badges: [
          `${events.length} scheduled`,
          "Shared invitations",
          "Month · week · year",
        ],
        contentClassName: "h-full",
        compactHeader: true,
        actions: (
          <>
            <div className="flex rounded-[12px] bg-white/90 p-1 shadow-sm">
              {VIEW_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={`min-h-10 rounded-[9px] px-3 text-[9px] font-bold uppercase tracking-[0.08em] transition ${
                    viewMode === option
                      ? "bg-black text-white"
                      : "text-gray-500 hover:text-black"
                  }`}
                  onClick={() => setViewMode(option)}
                >
                  {option}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="neuphormism-b-btn-gold min-h-11 rounded-[12px] px-4 text-[10px] font-bold uppercase tracking-[0.08em] text-black"
              onClick={() => openNewEventModal(new Date())}
            >
              New event
            </button>
          </>
        ),
      }
    : {
        className:
          "flex min-h-screen justify-center bg-[#f0f0f0] pb-[calc(7rem+env(safe-area-inset-bottom))] pt-3",
      };

  return (
    <CalendarRoot {...calendarRootProps}>
      <InviteResponseModal
        open={inviteModalOpen}
        event={inviteEvent}
        loading={inviteLoading}
        error={inviteError}
        onClose={closeInviteModal}
        onRespond={handleInviteResponse}
      />
      <EventModal
        open={modalOpen}
        event={editingEvent}
        onClose={resetEventModalState}
        onSave={saveEvent}
        onDelete={removeEvent}
        canDelete={Boolean(
          editingEvent?._id && editingEvent?.ownerEmail === profile?.email,
        )}
        canEdit={
          editingEvent ? canEditEvent(editingEvent) && modalForceEdit : true
        }
        readOnlyMessage={readOnlyMessage}
        defaultDate={newEventDate}
      />

      <div className="mx-auto h-full w-full max-w-none">
        <div
          className={`${
            usesEditorialShell
              ? "flex h-full min-h-0 w-full flex-col"
              : "w-full px-3"
          }`}
        >
          {!usesEditorialShell ? (
          <div
            className="relative mb-3 overflow-hidden rounded-[20px] neuphormism-b"
          >
            <div className="px-4 pb-3 pt-4">
              <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-[goldenrod]">
                Schedule &amp; coordinate
              </p>
              <h1 className="mt-1 text-[1.55rem] font-bold leading-none tracking-[-0.035em] text-black">
                Plan the session
              </h1>
              <p className="mt-2 max-w-[19rem] text-[11px] font-semibold leading-[1rem] text-gray-600">
                Keep rehearsals, shows and shared sessions visible in one place.
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-black/5 bg-white/35 p-2.5">
              <div className="flex rounded-[12px] bg-white p-1">
                {VIEW_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className={`rounded-[9px] px-3 py-2 text-[9px] font-bold uppercase transition ${
                      viewMode === option
                        ? "bg-black text-white"
                        : "text-gray-500"
                    }`}
                    onClick={() => setViewMode(option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="neuphormism-b-btn-gold flex h-10 w-10 items-center justify-center rounded-[12px] p-0 text-[1rem] font-bold uppercase text-black"
                onClick={() => {
                  openNewEventModal(new Date());
                }}
                aria-label="New event"
              >
                <FaPlus
                  aria-hidden="true"
                  size={14}
                  style={{ color: "#000" }}
                />
              </button>
            </div>
          </div>
          ) : null}

          {error ? (
            <div className="neuphormism-b p-4 text-red-600">{error}</div>
          ) : null}

          <div
            className={`grid grid-cols-1 items-stretch ${
              usesEditorialShell
                ? "h-full min-h-0 flex-1 grid-cols-[minmax(0,1.7fr)_20rem] gap-5"
                : isTouchLayout
                ? "gap-3"
                : "min-h-0 flex-1 gap-5 xl:grid-cols-[minmax(0,1.65fr),360px]"
            }`}
          >
            <div
              className={`neuphormism-b min-h-0 flex flex-col ${
                isTouchLayout ? "rounded-[18px] p-3" : "p-5"
              }`}
            >
              <div
                className={`flex items-center justify-between gap-3 ${
                  isTouchLayout ? "mb-3" : "mb-5"
                }`}
              >
                <button
                  type="button"
                  className={`neuphormism-b-btn font-bold uppercase ${
                    isTouchLayout
                      ? "flex h-9 w-9 items-center justify-center rounded-[11px] p-0 text-[10px]"
                      : "px-4 py-2 text-xs"
                  }`}
                  onClick={() => movePeriod(-1)}
                >
                  {isTouchLayout ? "<" : "Prev"}
                </button>
                <div className="text-center">
                  <h2
                    className={`${
                      isTouchLayout ? "text-[16px]" : "text-xl"
                    } font-bold uppercase`}
                  >
                    {isTouchLayout ? mobileCurrentLabel : currentLabel}
                  </h2>
                  <p className={`text-[11px] text-gray-500 uppercase mt-1 ${isTouchLayout ? "hidden" : ""}`}>
                    Double-click any event card to edit it.
                  </p>
                </div>
                <button
                  type="button"
                  className={`neuphormism-b-btn font-bold uppercase ${
                    isTouchLayout
                      ? "flex h-9 w-9 items-center justify-center rounded-[11px] p-0 text-[10px]"
                      : "px-4 py-2 text-xs"
                  }`}
                  onClick={() => movePeriod(1)}
                >
                  {isTouchLayout ? ">" : "Next"}
                </button>
              </div>

              {viewMode === "month" ? (
                <>
                  <div className={`grid grid-cols-7 text-center text-xs font-bold uppercase text-gray-500 ${
                    isTouchLayout ? "mb-2 gap-1 text-[10px]" : "mb-3 gap-3"
                  }`}>
                    {WEEKDAY_LABELS.map((label) => (
                      <div key={label}>{isTouchLayout ? label.slice(0, 1) : label}</div>
                    ))}
                  </div>
                  <div
                    className={`grid grid-cols-7 grid-rows-6 ${
                      isTouchLayout
                        ? "gap-1"
                        : "min-h-0 flex-1 gap-3"
                    }`}
                  >
                    {monthDays.map((day) => {
                      const key = formatDayKey(day);
                      const dayEvents = eventsByDay[key] || [];
                      const isCurrentMonth = sameMonth(day, viewDate);
                      const isSelected = sameDay(day, selectedDay);
                      const isToday = sameDay(day, new Date());

                      return (
                        <div
                          role="button"
                          tabIndex={0}
                          aria-label={`Select ${formatDisplayDate(day)}`}
                          key={key}
                          onClick={() => setSelectedDay(day)}
                          onKeyDown={(event) => {
                            if (event.key !== "Enter" && event.key !== " ") {
                              return;
                            }
                            event.preventDefault();
                            setSelectedDay(day);
                          }}
                          onPointerDown={() =>
                            isCompactLayout
                              ? startDayLongPress(day, dayEvents)
                              : undefined
                          }
                          onPointerUp={clearDayLongPress}
                          onPointerLeave={clearDayLongPress}
                          onPointerCancel={clearDayLongPress}
                          onDoubleClick={() => openNewEventModal(day)}
                          className={`text-left transition overflow-hidden ${
                            isTouchLayout
                              ? "h-[44px] min-h-[44px] rounded-[11px] p-1.5"
                              : "h-full min-h-0 rounded-3xl p-3"
                          } ${
                            isSelected
                              ? "bg-black text-white"
                              : "bg-white/80 text-black"
                          } ${!isCurrentMonth ? "opacity-45" : ""}`}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={`font-bold ${
                                isTouchLayout ? "text-[13px]" : "text-sm"
                              }`}
                            >
                              {day.getDate()}
                            </span>
                            {isToday && !isTouchLayout ? (
                              <span className="text-[10px] uppercase text-[goldenrod]">
                                Today
                              </span>
                            ) : null}
                          </div>

                          <div
                            className={`flex flex-wrap ${
                              isTouchLayout ? "mt-1 gap-1" : "mt-3 gap-1.5"
                            }`}
                          >
                            {dayEvents.slice(0, isTouchLayout ? 3 : 4).map((event) => (
                              <button
                                type="button"
                                key={event._id}
                                onDoubleClick={(eventClick) => {
                                  eventClick.stopPropagation();
                                  openEventEditor(event);
                                }}
                                onClick={(eventClick) => {
                                  eventClick.stopPropagation();
                                  setSelectedDay(day);
                                }}
                                className={`flex items-center justify-center rounded-md bg-white/90 shadow-sm ${
                                  isTouchLayout ? "h-4 w-4" : "h-6 w-6"
                                }`}
                                title={`${event.title} • ${formatReadableDate(event.startsAt)}`}
                                aria-label={event.title}
                              >
                                <CalendarEventIcon event={event} size={isTouchLayout ? 9 : 13} />
                              </button>
                            ))}
                            {dayEvents.length > (isTouchLayout ? 3 : 4) ? (
                              <div className="text-[10px] font-bold uppercase">
                                +{dayEvents.length - (isTouchLayout ? 3 : 4)}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : null}

              {viewMode === "week" ? (
                <div className="overflow-auto flex-1 min-h-0">
                  <div className="grid h-full min-h-0 min-w-[840px] grid-cols-7 gap-3">
                    {weekDays.map((day) => {
                      const key = formatDayKey(day);
                      const dayEvents = (eventsByDay[key] || []).sort(
                        (left, right) =>
                          new Date(left.startsAt) - new Date(right.startsAt),
                      );
                      const isToday = sameDay(day, new Date());

                      return (
                        <div
                          key={key}
                          className={`rounded-[28px] p-4 flex flex-col min-h-0 ${
                            sameDay(day, selectedDay)
                              ? "bg-black text-white"
                              : "bg-white/80"
                          }`}
                          onClick={() => setSelectedDay(day)}
                          onDoubleClick={() => openNewEventModal(day)}
                        >
                          <div className="mb-4 border-b border-black/10 pb-3">
                            <p className="text-xs uppercase font-bold opacity-70">
                              {WEEKDAY_LABELS[day.getDay()]}
                            </p>
                            <p className="text-2xl font-bold mt-1">
                              {day.getDate()}
                            </p>
                            {isToday ? (
                              <span className="text-[10px] uppercase text-[goldenrod]">
                                Today
                              </span>
                            ) : null}
                          </div>
                          <div className="space-y-3 flex-1 min-h-0 overflow-y-auto pr-1">
                            {dayEvents.length === 0 ? (
                              <div className="rounded-2xl bg-white/50 p-3 text-xs text-gray-500">
                                No events.
                              </div>
                            ) : (
                              dayEvents.map((event) => (
                                <div
                                  key={event._id}
                                  onDoubleClick={() => openEventEditor(event)}
                                  className={`rounded-2xl p-3 cursor-default ${
                                    sameDay(day, selectedDay)
                                      ? "bg-white/15 border border-white/10"
                                      : "bg-gray-100"
                                  }`}
                                >
                                  <div className="text-[11px] uppercase font-bold opacity-70">
                                    {formatTime(event.startsAt)}
                                  </div>
                                  <div className="font-bold mt-1">
                                    <span className="flex items-center gap-2">
                                      <CalendarEventIcon event={event} size={14} />
                                      {event.title}
                                    </span>
                                  </div>
                                  {event.description ? (
                                    <div className="text-xs mt-2 opacity-80 line-clamp-3">
                                      {event.description}
                                    </div>
                                  ) : null}
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {viewMode === "year" ? (
                <div className="flex-1 min-h-0 overflow-y-auto pr-1">
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                    {yearMonths.map((monthDate) => {
                      const miniGrid = getMiniMonthGrid(monthDate);
                      return (
                        <button
                          type="button"
                          key={monthDate.toISOString()}
                          className="rounded-[24px] bg-white/80 p-3 text-left"
                          onClick={() => {
                            setViewMode("month");
                            setViewDate(monthDate);
                            setSelectedDay(monthDate);
                          }}
                          onDoubleClick={() => openNewEventModal(monthDate)}
                        >
                          <h3 className="text-base font-bold uppercase mb-2">
                            {formatDisplayDate(monthDate)}
                          </h3>
                          <div className="grid grid-cols-7 gap-y-1 text-center text-[9px] text-gray-500 uppercase mb-1.5">
                            {WEEKDAY_LABELS.map((label) => (
                              <div key={label}>{label.slice(0, 1)}</div>
                            ))}
                          </div>
                          <div className="grid grid-cols-7 gap-y-1 text-center text-[13px]">
                            {miniGrid.map((day) => {
                              const dayEvents =
                                eventsByDay[formatDayKey(day)] || [];
                              const visibleEvents = dayEvents.slice(0, 3);
                              return (
                                <div
                                  key={day.toISOString()}
                                  className={`mx-auto flex h-8 w-8 flex-col items-center justify-center rounded-full ${
                                    sameDay(day, new Date()) &&
                                    sameMonth(day, monthDate)
                                      ? "bg-black text-white"
                                      : ""
                                  } ${sameMonth(day, monthDate) ? "" : "opacity-30"}`}
                                >
                                  <span>{day.getDate()}</span>
                                  {visibleEvents.length ? (
                                    <span className="mt-0.5 flex items-center justify-center gap-[2px]">
                                      {visibleEvents.map((event) => (
                                        <CalendarEventIcon
                                          key={event._id}
                                          event={event}
                                          size={7}
                                        />
                                      ))}
                                    </span>
                                  ) : null}
                                </div>
                              );
                            })}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>

            <div
              className={`flex min-h-0 flex-col ${
                isTouchLayout ? "gap-3" : "gap-5"
              }`}
            >
              <div
                className={`neuphormism-b ${
                  isTouchLayout ? "rounded-[18px] p-3" : "p-5"
                }`}
              >
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <h2
                      className={`${
                        isTouchLayout ? "text-[16px]" : "text-xl"
                      } font-bold uppercase`}
                    >
                      Selected Day
                    </h2>
                    <p className="mt-1 text-[11px] text-gray-600 sm:text-sm">
                      {formatDisplayDate(selectedDay)}
                    </p>
                  </div>
                  <div className="rounded-full bg-white px-3 py-1 text-[11px] font-bold uppercase text-gray-600">
                    {selectedEvents.length} events
                  </div>
                </div>

                <div
                  className={`${isTouchLayout ? "mt-3 space-y-2" : "mt-5 space-y-4"} ${
                    selectedEvents.length > 2
                      ? "max-h-[360px] overflow-y-auto pr-1"
                      : ""
                  }`}
                >
                  {loading ? (
                    <p className="text-sm">Loading events...</p>
                  ) : null}
                  {!loading && selectedEvents.length === 0 ? (
                    <div className="rounded-[14px] bg-white p-3 text-[11px] text-gray-500 sm:rounded-3xl sm:p-4 sm:text-sm">
                      No events scheduled for this day.
                    </div>
                  ) : null}

                  {!loading
                    ? selectedEvents.map((event) => (
                        <div
                          key={event._id}
                          className="w-full rounded-[14px] bg-white p-3 text-left sm:rounded-3xl sm:p-4"
                          onDoubleClick={() => openEventEditor(event)}
                          onPointerDown={() =>
                            isCompactLayout
                              ? startDayLongPress(new Date(event.startsAt), [
                                  event,
                                ])
                              : undefined
                          }
                          onPointerUp={clearDayLongPress}
                          onPointerLeave={clearDayLongPress}
                          onPointerCancel={clearDayLongPress}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex min-w-0 items-start gap-3">
                              <CalendarEventIcon event={event} size={18} className="mt-0.5" />
                              <div>
                              <h3 className="font-bold">{event.title}</h3>
                              <p className="text-xs text-gray-500 mt-1">
                                {formatReadableDate(event.startsAt)}
                              </p>
                              </div>
                            </div>
                            <span className="text-[10px] uppercase font-bold text-[goldenrod]">
                              {event.ownerEmail === profile?.email
                                ? "Owner"
                                : "Guest"}
                            </span>
                          </div>
                          {event.description ? (
                            <p className="text-sm mt-3 text-gray-700">
                              {event.description}
                            </p>
                          ) : null}
                          {event.eventType && event.eventType !== "manual" ? (
                            <div className="mt-3 rounded-[12px] bg-[#f4f3ef] p-3">
                              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[goldenrod]">
                                {getEventTypeLabel(event.eventType)}
                              </p>
                              {event.endsAt ? (
                                <p className="mt-1 text-[11px] font-semibold text-gray-600">
                                  {formatReadableDate(event.startsAt)} – {formatReadableDate(event.endsAt)}
                                </p>
                              ) : null}
                              {event.eventType === "training" ? (
                                <div className="mt-2 space-y-1 text-[11px] font-semibold text-gray-600">
                                  <p className="font-bold text-black">
                                    {event.metadata?.trainingName || event.title}
                                  </p>
                                  <p>
                                    {event.metadata?.lapCount || 0} laps · {formatDurationMs(event.metadata?.durationMs)} total · {event.metadata?.bpm || "—"} BPM
                                  </p>
                                  {(event.metadata?.laps || []).map((lap) => (
                                    <p key={lap.lapNumber}>
                                      {lap.name || `Lap ${lap.lapNumber}`}: {formatDurationMs(lap.splitMs)}
                                    </p>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          ) : null}
                          {event.invitedUsers?.length ? (
                            <p className="text-[11px] text-gray-500 mt-3 break-all">
                              Guests:{" "}
                              {event.invitedUsers
                                .map((user) => toLowercaseEmail(user.email))
                                .join(", ")}
                            </p>
                          ) : null}
                        </div>
                      ))
                    : null}
                </div>
              </div>

              {!isTouchLayout ? (
              <div className="neuphormism-b p-5 flex-1 min-h-0 flex flex-col">
                <h2 className="text-xl font-bold uppercase">Upcoming</h2>
                <div className="mt-5 flex-1 min-h-0 overflow-y-auto space-y-2 pr-1">
                  {upcomingEvents.length === 0 ? (
                    <div className="rounded-3xl bg-white p-4 text-sm text-gray-500">
                      No upcoming events yet.
                    </div>
                  ) : (
                    upcomingEvents.map((event) => (
                      <button
                        type="button"
                        key={event._id}
                        className="w-full rounded-3xl bg-white px-4 py-3 text-left"
                        onClick={() => {
                          setSelectedDay(new Date(event.startsAt));
                          setViewDate(new Date(event.startsAt));
                        }}
                        onDoubleClick={() => openEventEditor(event)}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-start gap-2.5">
                            <CalendarEventIcon event={event} size={16} className="mt-0.5" />
                            <div className="min-w-0">
                              <div className="font-bold truncate">{event.title}</div>
                            <div className="mt-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[goldenrod]">
                              {getEventTypeLabel(event.eventType)}
                            </div>
                            <div className="text-[11px] text-gray-500 mt-1">
                              {formatCompactDate(event.startsAt)}
                            </div>
                            </div>
                          </div>
                          <div className="max-w-[120px] text-[10px] font-bold break-all text-right text-gray-600 lowercase">
                            {toLowercaseEmail(event.ownerEmail)}
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </CalendarRoot>
  );
}

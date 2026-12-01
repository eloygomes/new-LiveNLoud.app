/* eslint-disable react/prop-types */
import { useEffect, useMemo, useState } from "react";
import { FiList, FiSearch, FiSend } from "react-icons/fi";
import { FaFilter, FaPlus, FaShareAlt } from "react-icons/fa";
import {
  fetchCurrentUserProfile,
  shareSetlists,
} from "../../Tools/Controllers";

export default function Tags({
  setlists = [],
  selectedSetlists = [],
  visibleSongsCount = 0,
  importedSetlists = [],
  toggleTag,
  handleDeleteSetlist,
  handleDeleteSetlists,
  handleAddSetlist,
  RiDeleteBin6Line,
  isTouchLayout = false,
  isPhoneLayout = false,
  desktop = false,
  librarySongs = [],
  setSelectedSetlists,
}) {
  const [activeTab, setActiveTab] = useState("tags");
  const [isEditing, setIsEditing] = useState(false);
  const [pendingRemovals, setPendingRemovals] = useState([]);
  const [newTagName, setNewTagName] = useState("");
  const [destinationEmail, setDestinationEmail] = useState("");
  const [friends, setFriends] = useState([]);
  const [shareStatus, setShareStatus] = useState("");
  const [shareError, setShareError] = useState("");
  const [sharing, setSharing] = useState(false);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ key: "name", direction: 1 });

  const songCounts = useMemo(() => {
    const counts = new Map();
    for (const song of librarySongs) {
      for (const name of new Set((song.setlist || []).map((tag) => tag.trim().toLowerCase()))) {
        counts.set(name, (counts.get(name) || 0) + 1);
      }
    }
    return counts;
  }, [librarySongs]);

  const countSongs = (tag) => songCounts.get(tag.trim().toLowerCase()) || 0;
  const filteredSetlists = desktop ? setlists
    .filter((tag) => tag.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => {
      const difference = sort.key === "songs" ? countSongs(a) - countSongs(b) : 0;
      return sort.direction * (difference || a.localeCompare(b));
    }) : [];
  const allFilteredSelected = filteredSetlists.length > 0 &&
    filteredSetlists.every((tag) => selectedSetlists.includes(tag));
  const changeSort = (key) => setSort((previous) => ({
    key,
    direction: previous.key === key ? -previous.direction : key === "songs" ? -1 : 1,
  }));

  const exportableSetlists = useMemo(() => {
    const source = selectedSetlists.length ? selectedSetlists : setlists;
    return source.filter(Boolean);
  }, [selectedSetlists, setlists]);

  const canSend =
    exportableSetlists.length > 0 &&
    destinationEmail.trim().length > 0 &&
    !sharing;

  const friendSuggestions = useMemo(() => {
    const query = destinationEmail.trim().toLowerCase();
    if (!query) return friends.slice(0, 5);
    return friends
      .filter((friend) => {
        const email = String(friend.counterpartEmail || "").toLowerCase();
        const username = String(friend.counterpartUsername || "").toLowerCase();
        const fullName = String(friend.counterpartFullName || "").toLowerCase();
        return (
          email.includes(query) ||
          username.includes(query) ||
          fullName.includes(query)
        );
      })
      .slice(0, 5);
  }, [destinationEmail, friends]);

  useEffect(() => {
    let cancelled = false;

    const loadFriends = async () => {
      try {
        const profile = await fetchCurrentUserProfile();
        if (cancelled) return;
        setFriends(
          Array.isArray(profile?.acceptedInvitations)
            ? profile.acceptedInvitations
            : [],
        );
      } catch (error) {
        if (!cancelled) {
          console.error("Failed to load friends for setlist share:", error);
          setFriends([]);
        }
      }
    };

    loadFriends();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleShareSetlists = async () => {
    const recipientEmail = destinationEmail.trim().toLowerCase();
    if (!recipientEmail || !exportableSetlists.length) return;

    setSharing(true);
    setShareStatus("");
    setShareError("");

    try {
      const share = await shareSetlists({
        recipientEmail,
        setlistNames: exportableSetlists,
      });
      setDestinationEmail("");
      setShareStatus(
        `Shared ${share?.songs?.length || 0} songs with ${recipientEmail}.`,
      );
    } catch (error) {
      setShareError(
        error?.response?.data?.message ||
          error?.message ||
          "Unable to share setlist.",
      );
    } finally {
      setSharing(false);
    }
  };

  const tagAnimationStyle = useMemo(
    () =>
      isEditing
        ? {
            animation: "tag-shake 0.45s ease-in-out infinite",
            transformOrigin: "center",
          }
        : {},
    [isEditing],
  );

  const startEditing = () => {
    setPendingRemovals([]);
    setIsEditing(true);
  };

  const addNewTag = async () => {
    const trimmed = newTagName.trim();
    if (!trimmed) return;
    await Promise.resolve(handleAddSetlist?.(trimmed));
    setNewTagName("");
  };

  const cancelEditing = () => {
    setPendingRemovals([]);
    setIsEditing(false);
  };

  const togglePendingRemoval = (tag) => {
    setPendingRemovals((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );
  };

  const handleSaveChanges = async () => {
    if (!pendingRemovals.length) {
      setIsEditing(false);
      return;
    }

    if (handleDeleteSetlists) {
      await handleDeleteSetlists(pendingRemovals);
    } else {
      for (const tag of pendingRemovals) {
        try {
          await Promise.resolve(handleDeleteSetlist(tag));
        } catch (error) {
          console.error("Erro ao remover setlist:", tag, error);
        }
      }
    }

    setPendingRemovals([]);
    setIsEditing(false);
  };

  return (
    <>
      <section
        className={
          isTouchLayout
            ? `rounded-[18px] border border-black/5 bg-white/55 shadow-[0_10px_28px_rgba(0,0,0,0.06)] ${
                isPhoneLayout ? "p-2" : "p-3"
              }`
            : "neuphormism-b p-4"
        }
      >
        {desktop ? (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-3 font-bold uppercase"><FiList /> Setlist Filters</h2>
              <p className="mt-1 text-sm text-gray-600">Search and select setlists to filter the song library.</p>
            </div>
            <div className="flex flex-wrap gap-2 text-sm font-bold">
              {[
                ["new", "New setlist", FaPlus],
                ["export", "Share", FaShareAlt],
              ].map(([tab, label, Icon]) => (
                <button key={tab} type="button" aria-pressed={activeTab === tab}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 ${activeTab === tab ? "neuphormism-b-btn-gold" : "neuphormism-b-btn"}`}
                  onClick={() => setActiveTab(activeTab === tab ? "tags" : tab)}>
                  <Icon /> {label}
                </button>
              ))}
              {activeTab !== "tags" && <button type="button" onClick={() => setActiveTab("tags")} className="neuphormism-b-btn rounded-lg px-3 py-2">Back to filters</button>}
            </div>
          </div>
        ) : <div
          className={
            isTouchLayout
              ? "flex flex-col gap-3"
              : "flex flex-row flex-1 items-start justify-between gap-3 "
          }
        >
          <div
            className={
              isTouchLayout
                ? "flex flex-col items-center text-center"
                : "w-1/2 flex flex-col"
            }
          >
            <h1 className={`${isTouchLayout ? "text-xs" : "text-sm"} font-bold uppercase`}>Setlist Filters</h1>
            {!isTouchLayout ? (
              <>
                <p className="mt-1 text-[11px] font-semibold text-gray-500">
                  Choose setlists to narrow the dashboard to the songs you need
                  for rehearsal, export, or playlist work.
                </p>
                <p className="mt-1 text-[11px] font-semibold text-gray-500">
                  Active filters stay connected to TXT/JSON export, sharing, and
                  playlist creation.
                </p>
              </>
            ) : null}
          </div>
          <div
            className={
              isTouchLayout
              ? `grid grid-cols-3 gap-1 rounded-[14px] bg-black/[0.04] p-1 ${
                  isPhoneLayout ? "mt-[-0.25rem]" : ""
                }`
                : "w-1/2 flex flex-row justify-between gap-2"
            }
          >
            <div className={isTouchLayout ? "hidden" : "w-1/4"}></div>
            <button
              type="button"
              className={`flex items-center justify-center gap-2 px-2 font-bold uppercase transition-colors ${
                isPhoneLayout ? "min-h-9 py-1.5 text-[10px]" : "min-h-11 py-2 text-xs"
              } ${
                isTouchLayout ? "rounded-[11px]" : "rounded-md"
              } ${
                isTouchLayout ? "" : "flex-1"
              } ${
                activeTab === "new"
                  ? isTouchLayout
                    ? "bg-[goldenrod] text-black shadow-[0_4px_12px_rgba(218,165,32,0.24)]"
                    : "neuphormism-b-btn-gold"
                  : isTouchLayout
                    ? "text-gray-500"
                    : "neuphormism-b-btn "
              }`}
              onClick={() => setActiveTab("new")}
            >
              <FaPlus className="h-3.5 w-3.5" />
              <span>New</span>
            </button>
            <button
              type="button"
              className={`flex items-center justify-center gap-2 px-2 font-bold uppercase transition-colors ${
                isPhoneLayout ? "min-h-9 py-1.5 text-[10px]" : "min-h-11 py-2 text-xs"
              } ${
                isTouchLayout ? "rounded-[11px]" : "rounded-md"
              } ${
                isTouchLayout ? "" : "flex-1"
              } ${
                activeTab === "tags"
                  ? isTouchLayout
                    ? "bg-[goldenrod] text-black shadow-[0_4px_12px_rgba(218,165,32,0.24)]"
                    : "neuphormism-b-btn-gold"
                  : isTouchLayout
                    ? "text-gray-500"
                    : "neuphormism-b-btn "
              }`}
              onClick={() => setActiveTab("tags")}
            >
              <FaFilter className="h-3.5 w-3.5" />
              <span>Tags</span>
            </button>
            <button
              type="button"
              className={`flex items-center justify-center gap-2 px-2 font-bold uppercase transition-colors ${
                isPhoneLayout ? "min-h-9 py-1.5 text-[10px]" : "min-h-11 py-2 text-xs"
              } ${
                isTouchLayout ? "rounded-[11px]" : "rounded-md"
              } ${
                isTouchLayout ? "" : "flex-1"
              } ${
                activeTab === "export"
                  ? isTouchLayout
                    ? "bg-[goldenrod] text-black shadow-[0_4px_12px_rgba(218,165,32,0.24)]"
                    : "neuphormism-b-btn-gold"
                  : isTouchLayout
                    ? "text-gray-500"
                    : "neuphormism-b-btn "
              }`}
              onClick={() => setActiveTab("export")}
            >
              <FaShareAlt className="h-3.5 w-3.5" />
              <span>Share</span>
            </button>
          </div>
        </div>

        }
        {activeTab === "new" ? (
          <div className="mt-3">
            <div>
              <h2 className="text-[11px] font-bold uppercase text-gray-600">
                New setlist
              </h2>
              <p className="mt-1 text-[11px] font-semibold text-gray-500">
                Create a reusable setlist label. New setlists are immediately
                selected as dashboard filters, so you can start building a
                rehearsal group without leaving Options.
              </p>
            </div>

            <div className={`mt-4 flex gap-2 ${isTouchLayout ? "flex-col" : ""}`}>
              <input
                type="text"
                className="input-neumorfismo min-w-0 flex-1 rounded-lg border border-transparent bg-[#e0e0e0] px-3 py-2 text-[16px] font-semibold outline-none focus:border-[goldenrod] md:text-sm"
                placeholder="Add new setlist"
                value={newTagName}
                onChange={(event) => setNewTagName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addNewTag();
                  }
                }}
              />
              <button
                type="button"
                className={`flex items-center justify-center gap-2 px-5 py-2 text-sm font-bold uppercase neuphormism-b-btn-gold ${isTouchLayout ? "min-h-11 rounded-xl" : "rounded-lg"}`}
                onClick={addNewTag}
              >
                <FaPlus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>
        ) : null}

        {activeTab === "tags" && desktop ? (
          <div className="mt-4 space-y-3">
            <label className="flex items-center gap-3 rounded-lg border border-amber-600 bg-white/60 px-3 focus-within:ring-2 focus-within:ring-amber-500">
              <FiSearch aria-hidden="true" />
              <input className="w-full bg-transparent py-2 text-sm outline-none" type="search" aria-label="Search setlists"
                placeholder="Search setlists..." value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase">Selected setlists ({selectedSetlists.length})</span>
              {selectedSetlists.map((tag) => (
                <button type="button" key={tag} aria-label={`Remove ${tag} filter`} onClick={() => toggleTag(tag)}
                  className="rounded-md border border-black/10 bg-white/70 px-2 py-1 text-xs font-semibold">{tag} ×</button>
              ))}
              {selectedSetlists.length > 0 && <button type="button" className="text-sm font-bold text-amber-800 underline" onClick={() => setSelectedSetlists([])}>Clear</button>}
            </div>
            <div className="max-h-[26rem] overflow-auto rounded-lg border border-black/10">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-[#e9e9e9] text-xs uppercase">
                  <tr>
                    <th className="w-10 p-2 text-center">
                      <input type="checkbox" aria-label="Select all matching setlists" className="accent-amber-600"
                        checked={allFilteredSelected} disabled={isEditing || !filteredSetlists.length}
                        onChange={() => setSelectedSetlists((previous) => allFilteredSelected
                          ? previous.filter((tag) => !filteredSetlists.includes(tag))
                          : [...new Set([...previous, ...filteredSetlists])])} />
                    </th>
                    {[[ "name", "Setlist" ], [ "songs", "Songs" ]].map(([key, label]) => (
                      <th key={key} scope="col" className="p-2" aria-sort={sort.key === key ? (sort.direction === 1 ? "ascending" : "descending") : "none"}>
                        <button type="button" onClick={() => changeSort(key)}>{label} {sort.key === key ? (sort.direction === 1 ? "↑" : "↓") : "↕"}</button>
                      </th>
                    ))}
                    {isEditing && <th scope="col" className="p-2">Remove</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredSetlists.map((tag) => (
                    <tr key={tag} className="odd:bg-white/50 even:bg-black/[0.035]">
                      <td className="p-2 text-center"><input type="checkbox" aria-label={tag} className="accent-amber-600"
                        checked={selectedSetlists.includes(tag)} disabled={isEditing} onChange={() => toggleTag(tag)} /></td>
                      <th scope="row" className="break-all p-2 font-semibold">{tag}</th>
                      <td className="p-2 tabular-nums">{countSongs(tag)}</td>
                      {isEditing && <td className="p-2"><input type="checkbox" aria-label={`Mark ${tag} for removal`}
                        checked={pendingRemovals.includes(tag)} onChange={() => togglePendingRemoval(tag)} /></td>}
                    </tr>
                  ))}
                  {!filteredSetlists.length && <tr><td colSpan={isEditing ? 4 : 3} className="p-4 text-gray-600">No setlists found.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
              <span>{visibleSongsCount} visible songs</span>
              {isEditing ? <div className="flex gap-3">
                <button type="button" onClick={cancelEditing}>Cancel</button>
                <button type="button" disabled={!pendingRemovals.length} onClick={handleSaveChanges} className="text-amber-800 disabled:opacity-50">Save</button>
              </div> : <button type="button" onClick={startEditing} className="neuphormism-b-btn rounded-lg px-3 py-1">Edit</button>}
            </div>
          </div>
        ) : activeTab === "tags" ? (
          <div className={isPhoneLayout ? "mt-2" : "mt-4"}>
            <div className={`flex items-center justify-between ${isPhoneLayout ? "gap-2" : "flex-wrap gap-3"}`}>
              <div>
                <h2 className={`text-[11px] font-bold uppercase text-gray-600 ${isTouchLayout ? "mt-1" : "mt-5"}`}>
                  Filter dashboard by setlist
                </h2>
                <p className={`mt-1 font-semibold text-gray-500 ${isPhoneLayout ? "text-[9px] leading-3" : "text-[11px]"}`}>
                  {isTouchLayout
                    ? "Tap any setlist to show only its songs. Active filters appear in gold."
                    : "Click one or more setlists to filter the song table. Gold tags are active filters; clicking them again removes them."}
                </p>
              </div>
              <div className="flex gap-2">
                {!isEditing ? (
                  <button
                    type="button"
                    onClick={startEditing}
                    className={`rounded-full font-bold transition-colors neuphormism-b-btn ${isPhoneLayout ? "px-3 py-1.5 text-[11px]" : "px-4 py-2 text-sm"}`}
                  >
                    Edit
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={cancelEditing}
                    className={`rounded-full font-bold transition-colors neuphormism-b-btn ${isPhoneLayout ? "px-2.5 py-1.5 text-[10px]" : "px-4 py-2 text-sm"}`}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveChanges}
                      className={`rounded-full font-bold transition-colors disabled:opacity-60 neuphormism-b-btn-gold ${isPhoneLayout ? "px-2.5 py-1.5 text-[10px]" : "px-4 py-2 text-sm"}`}
                      disabled={pendingRemovals.length === 0}
                    >
                      Save
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className={isPhoneLayout ? "mt-2" : "mt-4"}>
              {setlists.length === 0 ? (
                <p className="italic text-sm">Nenhuma setlist cadastrada.</p>
              ) : (
                <div
                  className={
                    isTouchLayout
                      ? isPhoneLayout
                        ? "grid grid-cols-3 gap-1.5"
                        : "grid grid-cols-2 gap-2 sm:grid-cols-3"
                      : "flex flex-wrap gap-2"
                  }
                >
                  {setlists.map((tag, index) => {
                    const isActive = selectedSetlists.includes(tag);
                    const willRemove = pendingRemovals.includes(tag);
                    return (
                      <button
                        type="button"
                        key={`${tag}-${index}`}
                        className={`setlist-tag-button ${
                          isActive ? "setlist-tag-button-active" : ""
                        } ${
                          willRemove
                            ? "setlist-tag-button-removing ring-2 ring-red-600"
                            : ""
                        } ${isEditing ? "setlist-tag-button-editing" : ""}`}
                        onClick={() => !isEditing && toggleTag(tag)}
                        onKeyDown={(event) => {
                          if (isEditing) return;
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            toggleTag(tag);
                          }
                        }}
                        role={isEditing ? undefined : "button"}
                        tabIndex={isEditing ? undefined : 0}
                        title={
                          isActive
                            ? "Clique para remover este filtro"
                            : "Clique para adicionar este filtro"
                        }
                        style={{
                          minWidth: isTouchLayout ? "0" : undefined,
                          margin: isTouchLayout ? "0" : undefined,
                          padding: isPhoneLayout
                            ? "7px 5px"
                            : isTouchLayout
                              ? "15px 12px"
                              : undefined,
                          minHeight: isPhoneLayout
                            ? "34px"
                            : isTouchLayout
                              ? "56px"
                              : undefined,
                          fontSize: isPhoneLayout
                            ? "10px"
                            : isTouchLayout
                              ? "14px"
                              : undefined,
                          ...tagAnimationStyle,
                        }}
                      >
                        <span className={isPhoneLayout ? "block min-w-0 truncate" : undefined}>{tag}</span>
                        {isEditing && (
                          <RiDeleteBin6Line
                            className={`ml-1 h-4 w-4 ${
                              willRemove ? "text-red-500" : ""
                            }`}
                            title={
                              willRemove
                                ? "Clique para desfazer a remoção"
                                : "Remover setlist do sistema"
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePendingRemoval(tag);
                            }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : null}

        {activeTab === "export" ? (
          <div
            className={
              isTouchLayout ? "mt-4 rounded-[14px] bg-white/55 p-3" : "mt-4"
            }
          >
            {/* <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[11px] font-bold uppercase text-gray-600">
                  Export selected setlists
                </h2>
                <p className="mt-1 text-[11px] font-semibold text-gray-500">
                  Uses the active tags first, or all setlists when none are
                  selected.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="neuphormism-b-btn flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-[#9ca3af] transition-transform hover:bg-[goldenrod] hover:text-black active:scale-95"
                >
                  <FiUpload />
                  Import
                </button>
                <button
                  type="button"
                  disabled={!exportableSetlists.length}
                  className={`neuphormism-b-btn flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-transform ${
                    exportableSetlists.length
                      ? "text-[#9ca3af] hover:bg-[goldenrod] hover:text-black active:scale-95"
                      : "cursor-not-allowed opacity-50"
                  }`}
                >
                  <FiDownload />
                  Export
                </button>
              </div>
            </div> */}

            <h2 className="text-[11px] font-bold uppercase text-gray-600">
              Share setlists
            </h2>
            <p className="mt-1 text-[11px] font-semibold text-gray-500">
              Send the selected setlists to an accepted friend. If no filters
              are active, every available setlist is prepared for sharing.
            </p>
            <div className="mt-3 flex max-h-20 min-h-9 flex-wrap gap-2 overflow-y-auto rounded-lg border border-black/5 bg-white/50 p-2">
              {exportableSetlists.length ? (
                exportableSetlists.map((setlist) => (
                  <span
                    key={setlist}
                    className="rounded-full bg-black/5 px-3 py-1 text-[11px] font-bold text-gray-700"
                  >
                    {setlist}
                  </span>
                ))
              ) : (
                <p className="text-[11px] font-semibold text-gray-500">
                  No setlists available.
                </p>
              )}
            </div>

            <div className="relative mt-3 grid grid-cols-[1fr,auto] gap-2">
              <div className="relative min-w-0">
                <input
                  type="email"
                  value={destinationEmail}
                  onChange={(event) => {
                    setDestinationEmail(event.target.value.toLowerCase());
                    setShareStatus("");
                    setShareError("");
                  }}
                  className={`w-full min-w-0 border border-gray-300 bg-white px-3 py-2 text-[16px] font-semibold text-gray-700 outline-none focus:border-[goldenrod] md:text-sm ${isTouchLayout ? "min-h-11 rounded-xl" : "rounded-lg"}`}
                  placeholder="friend@email.com"
                />
                {destinationEmail && friendSuggestions.length > 0 ? (
                  <div className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg">
                    {friendSuggestions.map((friend) => (
                      <button
                        key={friend.counterpartEmail}
                        type="button"
                        className="w-full px-3 py-2 text-left text-xs hover:bg-gray-100"
                        onClick={() => {
                          setDestinationEmail(
                            String(friend.counterpartEmail || "").toLowerCase(),
                          );
                          setShareStatus("");
                          setShareError("");
                        }}
                      >
                        <span className="font-bold text-gray-800">
                          {friend.counterpartEmail}
                        </span>
                        {friend.counterpartFullName ||
                        friend.counterpartUsername ? (
                          <span className="ml-2 font-semibold text-gray-500">
                            {friend.counterpartFullName ||
                              `@${friend.counterpartUsername}`}
                          </span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                disabled={!canSend}
                onClick={handleShareSetlists}
                className={`flex min-w-11 items-center justify-center rounded-lg px-3 text-sm font-bold transition-transform ${
                  canSend
                    ? "bg-[goldenrod] text-black active:scale-95"
                    : "cursor-not-allowed bg-gray-400 text-white"
                }`}
                aria-label="Send setlist"
              >
                {sharing ? "..." : <FiSend />}
              </button>
            </div>

            {shareStatus ? (
              <p className="mt-2 text-[11px] font-semibold text-green-700">
                {shareStatus}
              </p>
            ) : null}
            {shareError ? (
              <p className="mt-2 text-[11px] font-semibold text-red-600">
                {shareError}
              </p>
            ) : null}

            {!isTouchLayout ? (
              <>
                <p className="mt-3 text-[11px] font-bold uppercase text-gray-600">
                  Imported
                </p>
                <div className="mt-1 min-h-8 rounded-lg border border-black/5 bg-white/50 p-2">
                  {importedSetlists.length ? (
                    <div className="flex flex-wrap gap-2">
                      {importedSetlists.map((setlist) => (
                        <span
                          key={setlist}
                          className="rounded-full bg-black/5 px-3 py-1 text-[11px] font-bold text-gray-700"
                        >
                          {setlist}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] font-semibold text-gray-500">
                      No imported setlists yet.
                    </p>
                  )}
                </div>
              </>
            ) : null}
          </div>
        ) : null}

        <div className={`relative top-auto mt-auto border-t border-black/5 ${isPhoneLayout ? "pt-2" : "pt-3"}`}>
          <div className={`flex flex-wrap items-center justify-between rounded-lg bg-white/50 font-bold text-gray-700 ${isPhoneLayout ? "gap-1 px-2 py-1.5 text-[9px]" : "gap-2 px-3 py-2 text-[11px]"}`}>
            <span>
              {selectedSetlists.length
                ? `${selectedSetlists.length} active setlist filter${selectedSetlists.length === 1 ? "" : "s"}`
                : "No active setlist filter"}
            </span>
            <span className={`rounded-full bg-[goldenrod] text-black ${isPhoneLayout ? "px-2 py-1" : "px-3 py-1"}`}>
              {visibleSongsCount} selected song
              {visibleSongsCount === 1 ? "" : "s"}
            </span>
          </div>
        </div>
      </section>
      <style>{`
      @keyframes tag-shake {
        0% { transform: rotate(-2deg) scale(0.98); }
        25% { transform: rotate(2deg) scale(1.02); }
        50% { transform: rotate(-3deg) scale(0.99); }
        75% { transform: rotate(3deg) scale(1.01); }
        100% { transform: rotate(-2deg) scale(1); }
      }
    `}</style>
    </>
  );
}

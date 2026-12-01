import { useEffect, useState, useCallback, useMemo } from "react";
import DashList2Items from "./DashList2Items";
import { dashboardInstruments } from "./dashboardInstruments";
import DashboardOptions from "./DashboardOptions";
import SnackBar from "../../Tools/SnackBar";
import {
  fetchUserSongs,
  getOfflineStatus,
  loadSelectedSetlists,
  saveSelectedSetlists,
  syncOfflineQueue,
} from "../../Tools/Controllers";
import {
  setLocalStorageItemSafe,
  setLocalStorageJsonSafe,
} from "../../Tools/storageSafe";
import { useCompactAppLayout } from "../../Tools/responsiveLayout";

const SONG_NUMBER_SORT_ORDER_KEY = "dashboardSongNumberSortOrder";
const TABLET_COLUMNS_LIMIT = 9;
const FIXED_TRAILING_COLUMNS = ["instruments"];
const INSTRUMENT_PROGRESSION_COLUMNS = dashboardInstruments.map(
  ({ key, modalLabel, icon, guitarNumber }) => ({
    key: `${key}Progression`,
    label: `${modalLabel} progression`,
    sortable: `${key}Progression`,
    icon,
    guitarNumber,
  }),
);
const INSTRUMENT_PROGRESSION_COLUMN_KEYS = INSTRUMENT_PROGRESSION_COLUMNS.map(({ key }) => key);
const DEFAULT_VISIBLE_COLUMNS = [...INSTRUMENT_PROGRESSION_COLUMN_KEYS, "guitarPro", "notes", "instruments"];
const TABLET_DEFAULT_VISIBLE_COLUMNS = [
  ...INSTRUMENT_PROGRESSION_COLUMN_KEYS,
  "guitarPro",
  "notes",
  "tags",
  "videos",
  "addedDate",
  "lastPlay",
  "instruments",
];
const OPTIONAL_COLUMNS = [
  ...INSTRUMENT_PROGRESSION_COLUMNS,
  { key: "guitarPro", label: "GUITAR PRO", sortable: "guitarPro" },
  { key: "notes", label: "NOTES", sortable: "notes" },
  { key: "tags", label: "TAGS", sortable: "tags" },
  { key: "videos", label: "VIDEOS", sortable: "videos" },
  { key: "addedDate", label: "DATE ADDED", sortable: "addedDate" },
  { key: "lastPlay", label: "LAST PLAY", sortable: "lastPlay" },
  { key: "instruments", label: "INSTRUMENTS", sortable: "instruments" },
];

const COLUMN_LAYOUTS = {
  guitarPro: [76, 0.4],
  notes: [54, 0.25],
  tags: [128, 1.5],
  videos: [60, 0.3],
  instruments: [216, 1.25],
  addedDate: [98, 0.45],
  lastPlay: [98, 0.45],
};

const normalizeVisibleColumns = (
  columns,
  selectableLimit = Infinity,
) => {
  const validKeys = OPTIONAL_COLUMNS.map((column) => column.key);
  const selectedColumns = Array.isArray(columns) ? columns : [];
  const selectedKeys = new Set(selectedColumns.flatMap((key) =>
    key === "progression" ? INSTRUMENT_PROGRESSION_COLUMN_KEYS : [key],
  ));
  const selectedOptionalColumns = validKeys.filter(
    (key) => selectedKeys.has(key) && !FIXED_TRAILING_COLUMNS.includes(key),
  ).slice(0, selectableLimit);

  return [
    ...selectedOptionalColumns,
    ...FIXED_TRAILING_COLUMNS.filter((key) => validKeys.includes(key)),
  ];
};

function DashList2({ searchTerm = "" }) {
  const isMobile = useCompactAppLayout();
  const [sortColumn, setSortColumn] = useState(() =>
    localStorage.getItem(SONG_NUMBER_SORT_ORDER_KEY) === "desc" ? "number" : "",
  );
  const [sortOrder, setSortOrder] = useState(() =>
    localStorage.getItem(SONG_NUMBER_SORT_ORDER_KEY) === "desc" ? "desc" : "asc",
  );
  const [optStatus, setOptStatus] = useState(false);
  const [songs, setSongs] = useState([]);
  const [songsLoaded, setSongsLoaded] = useState(false);
  const [selectedSetlists, setSelectedSetlists] = useState(() =>
    loadSelectedSetlists(),
  );
  const [isUserHubOpen, setIsUserHubOpen] = useState(false);
  const [offlineInfo, setOfflineInfo] = useState({
    offlineMode: false,
    contentEnabled: false,
    reauthRequired: false,
    pendingChanges: 0,
    offlineEnabledCount: 0,
    totalSongs: 0,
  });
  const [showSnackBar, setShowSnackBar] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState({
    title: "",
    message: "",
  });
  const isTabletColumnLimited =
    typeof window !== "undefined" &&
    !isMobile &&
    window.innerWidth >= 768 &&
    window.innerWidth < 1366;
  const isTabletCompactLayout =
    isMobile &&
    typeof window !== "undefined" &&
    window.innerWidth >= 768;
  const visibleColumnsStorageKey = isTabletCompactLayout
    ? "dashboardVisibleColumnsTablet"
    : "dashboardVisibleColumns";
  const maxSelectableColumns = isTabletColumnLimited
    ? TABLET_COLUMNS_LIMIT
    : OPTIONAL_COLUMNS.length;
  const canSelectAllColumns = maxSelectableColumns >= OPTIONAL_COLUMNS.length;
  const [visibleColumns, setVisibleColumns] = useState(() => {
    try {
      const stored = JSON.parse(
        localStorage.getItem(visibleColumnsStorageKey) || "null",
      );
      const validStored = Array.isArray(stored)
        ? stored.filter((key) =>
            key === "progression" || OPTIONAL_COLUMNS.some((column) => column.key === key),
          )
        : [];
      if (!validStored.length) {
        return isTabletCompactLayout
          ? normalizeVisibleColumns(TABLET_DEFAULT_VISIBLE_COLUMNS)
          : normalizeVisibleColumns(DEFAULT_VISIBLE_COLUMNS);
      }
      return typeof window !== "undefined" &&
        !isMobile &&
        window.innerWidth >= 768 &&
        window.innerWidth < 1366 &&
        validStored.filter((key) => !FIXED_TRAILING_COLUMNS.includes(key)).length >
          TABLET_COLUMNS_LIMIT
        ? normalizeVisibleColumns(validStored, TABLET_COLUMNS_LIMIT)
        : normalizeVisibleColumns(validStored);
    } catch {
      return isTabletCompactLayout
        ? normalizeVisibleColumns(TABLET_DEFAULT_VISIBLE_COLUMNS)
        : normalizeVisibleColumns(DEFAULT_VISIBLE_COLUMNS);
    }
  });

  const loadSongs = useCallback(async () => {
    const { songs, fullName, username } = await fetchUserSongs();
    const status = getOfflineStatus();

    setSongs(songs);
    setSongsLoaded(true);
    setOfflineInfo({
      offlineMode: status.offlineMode,
      contentEnabled: status.contentEnabled,
      reauthRequired: status.reauthRequired,
      pendingChanges: status.pendingChanges,
      offlineEnabledCount: status.offlineEnabledSongs?.length || 0,
      totalSongs: songs.length,
    });

    setLocalStorageItemSafe("fullName", fullName);
    setLocalStorageItemSafe("username", username);
  }, []);

  // Carrega as músicas da API
  useEffect(() => {
    loadSongs();
  }, [loadSongs]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") {
        loadSongs();
      }
    };
    const refreshTimer = window.setInterval(refreshWhenVisible, 15000);

    window.addEventListener("dashboard-refresh-songs", loadSongs);
    window.addEventListener("sustenido:songs-updated", loadSongs);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      window.clearInterval(refreshTimer);
      window.removeEventListener("dashboard-refresh-songs", loadSongs);
      window.removeEventListener("sustenido:songs-updated", loadSongs);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [loadSongs]);

  useEffect(() => {
    const handleOpenMobileFilter = () => {
      if (isMobile) {
        setOptStatus(true);
      }
    };

    window.addEventListener(
      "dashboard-mobile-open-filter",
      handleOpenMobileFilter,
    );

    return () => {
      window.removeEventListener(
        "dashboard-mobile-open-filter",
        handleOpenMobileFilter,
      );
    };
  }, [isMobile]);

  useEffect(() => {
    const handleUserHubVisibilityChange = (event) => {
      setIsUserHubOpen(Boolean(event.detail?.open));
    };

    window.addEventListener(
      "userhub-visibility-change",
      handleUserHubVisibilityChange,
    );

    return () => {
      window.removeEventListener(
        "userhub-visibility-change",
        handleUserHubVisibilityChange,
      );
    };
  }, []);

  useEffect(() => {
    saveSelectedSetlists(selectedSetlists);
    window.dispatchEvent(
      new CustomEvent("dashboard-filter-state-change", {
        detail: { active: selectedSetlists.length > 0 },
      }),
    );
  }, [selectedSetlists]);

  useEffect(() => {
    if (!isTabletColumnLimited) return;

    setVisibleColumns((current) => {
      const selectableCount = current.filter(
        (key) => !FIXED_TRAILING_COLUMNS.includes(key),
      ).length;
      if (selectableCount <= TABLET_COLUMNS_LIMIT) return current;

      const next = normalizeVisibleColumns(current, TABLET_COLUMNS_LIMIT);
      setLocalStorageJsonSafe("dashboardVisibleColumns", next);
      return next;
    });
  }, [isTabletColumnLimited]);

  const filteredSongs = useMemo(() => {
    const trimmedFilters = selectedSetlists.map((filter) =>
      filter.trim().toLowerCase(),
    );

    if (!trimmedFilters.length) return songs;

    return songs.filter((song) => {
      const songSetlists = (song.setlist || []).map((setlist) =>
        setlist.trim().toLowerCase(),
      );
      return trimmedFilters.some((filter) => songSetlists.includes(filter));
    });
  }, [selectedSetlists, songs]);

  // ===== NOVO: aplica busca em cima de filteredSongs =====
  const displaySongs = useMemo(() => {
    if (!searchTerm) return filteredSongs;

    const term = searchTerm.toLowerCase();

    return filteredSongs.filter((song) => {
      const songName = (song.song || "").toLowerCase();
      const artistName = (song.artist || "").toLowerCase();

      return songName.includes(term) || artistName.includes(term);
    });
  }, [filteredSongs, searchTerm]);

  // Ordenação simples (na DashList2Items a ordenação é reaplicada)
  const toggleSongNumberOrder = () => {
    const currentOrder = sortColumn === "number" ? sortOrder : "asc";
    const nextOrder = currentOrder === "desc" ? "asc" : "desc";

    setSortColumn("number");
    setSortOrder(nextOrder);
    setLocalStorageItemSafe(SONG_NUMBER_SORT_ORDER_KEY, nextOrder);
  };

  const handleSort = (column) => {
    if (column === "number") {
      toggleSongNumberOrder();
      return;
    }

    if (sortColumn === column) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(column);
      setSortOrder("asc");
    }
  };

  const toggleOptions = () => {
    if (!optStatus) {
      window.dispatchEvent(new CustomEvent("close-all-modals"));
    }
    setOptStatus((current) => !current);
  };

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("dashboard-options-visibility-change", {
        detail: { open: optStatus },
      }),
    );
  }, [optStatus]);

  const handleToggleColumn = (columnKey) => {
    if (FIXED_TRAILING_COLUMNS.includes(columnKey)) return;

    setVisibleColumns((current) => {
      const isSelected = current.includes(columnKey);
      const nextSelectionBase = isSelected
        ? current.filter((key) => key !== columnKey)
        : [...current, columnKey];
      const next = normalizeVisibleColumns(nextSelectionBase);
      const selectableCount = next.filter(
        (key) => !FIXED_TRAILING_COLUMNS.includes(key),
      ).length;

      if (selectableCount > maxSelectableColumns) {
        return current;
      }

      setLocalStorageJsonSafe(visibleColumnsStorageKey, next);
      return next;
    });
  };

  const orderedVisibleColumns = normalizeVisibleColumns(
    visibleColumns,
    Infinity,
  );
  const tracks = [
    [36, 0],
    [132, 1.5],
    [108, 1.1],
    ...orderedVisibleColumns.map((key) => COLUMN_LAYOUTS[key] || [44, 0.15]),
  ];
  const listGridTemplateColumns = tracks.map(([minimum, weight]) =>
    weight ? `minmax(${minimum}px, ${weight}fr)` : `${minimum}px`,
  ).join(" ");
  const tableMinimumWidth = tracks.reduce((sum, [minimum]) => sum + minimum, 24)
    + (tracks.length - 1) * 4;

  return (
    <div className="h-full min-h-0 w-full overflow-hidden">
      <div className={`${showSnackBar ? "block opacity-100" : "hidden"}`}>
        <SnackBar snackbarMessage={snackbarMessage} />
      </div>
      <DashboardOptions
        optStatus={optStatus}
        setOptStatus={setOptStatus}
        selectedSetlists={selectedSetlists}
        setSelectedSetlists={setSelectedSetlists}
        visibleSongs={displaySongs}
        librarySongs={songs}
        visibleColumns={visibleColumns}
        onToggleColumn={handleToggleColumn}
        canSelectAllColumns={canSelectAllColumns}
        maxSelectableColumns={maxSelectableColumns}
        songNumberSortOrder={
          sortColumn === "number" ? sortOrder : "asc"
        }
        onToggleSongNumberOrder={toggleSongNumberOrder}
        offlineInfo={offlineInfo}
        onOfflineStateChanged={loadSongs}
        onNotify={({ title, message }) => {
          setSnackbarMessage({ title, message });
          setShowSnackBar(true);
        }}
        onSyncOffline={async () => {
          const result = await syncOfflineQueue().catch(() => ({ synced: 0 }));
          await loadSongs();
          setSnackbarMessage({
            title: result.synced ? "Success" : "Info",
            message: result.synced
              ? `Synced ${result.synced} pending change(s).`
              : "Still offline or nothing new to sync.",
          });
          setShowSnackBar(true);
        }}
        style={{ display: optStatus ? "block" : "none" }}
      />

      {isMobile ? (
        <div className="flex h-full min-h-0 flex-col">
          <div
            data-dashboard-scroll-container="true"
            className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-[#f0f0f0] pb-4"
          >
            <ul className="min-h-full bg-[#f0f0f0]">
              <DashList2Items
                sortColumn={sortColumn}
                sortOrder={sortOrder}
                songs={displaySongs}
                hasAnySongs={songs.length > 0}
                isLoading={!songsLoaded}
                visibleColumns={orderedVisibleColumns}
                gridTemplateColumns={listGridTemplateColumns}
                offlineMode={offlineInfo.offlineMode}
                onSongsChanged={loadSongs}
              />
            </ul>
          </div>
        </div>
      ) : (
        // ----- MODO DESKTOP -----
        <div className="mx-auto h-full min-h-0 w-full overflow-auto">
          <div className="flex min-h-full flex-col rounded-lg" style={{ minWidth: tableMinimumWidth }}>
            {!optStatus ? (
              <div className="dashboard-column-header sticky top-0 z-40 shrink-0 bg-[#eee]">
                <div className="neuphormism-b !bg-[#dddbdb] mt-2">
                  <div
                    className="grid items-center gap-1 rounded-t-md px-3 py-3 text-xs leading-tight"
                    style={{
                      gridTemplateColumns: listGridTemplateColumns,
                    }}
                  >
                    <button
                      type="button"
                      aria-label="Inverter ordem das músicas"
                      className="cursor-pointer text-center"
                      onClick={() => handleSort("number")}
                    >
                      N
                      {sortColumn === "number" && (
                        <span>{sortOrder === "asc" ? " ▲" : " ▼"}</span>
                      )}
                    </button>
                    <div
                      className="cursor-pointer px-2"
                      onClick={() => handleSort("song")}
                    >
                      SONGS
                      {sortColumn === "song" && (
                        <span>{sortOrder === "asc" ? " ▲" : " ▼"}</span>
                      )}
                    </div>
                    <div
                      className="cursor-pointer px-2"
                      onClick={() => handleSort("artist")}
                    >
                      ARTISTS
                      {sortColumn === "artist" && (
                        <span>{sortOrder === "asc" ? " ▲" : " ▼"}</span>
                      )}
                    </div>
                    {OPTIONAL_COLUMNS.filter((column) =>
                      orderedVisibleColumns.includes(column.key),
                    )
                      .sort(
                        (a, b) =>
                          orderedVisibleColumns.indexOf(a.key) -
                          orderedVisibleColumns.indexOf(b.key),
                      )
                      .map((column) => (
                        <button
                          key={column.key}
                          type="button"
                          aria-label={column.label}
                          title={column.label}
                          className="flex min-h-6 items-center justify-center gap-0.5 text-center"
                          onClick={() => handleSort(column.sortable)}
                        >
                            {column.icon ? (
                              <span aria-hidden="true" className="inline-flex items-center gap-0.5">
                                <column.icon className="size-5" />
                                {column.guitarNumber && <small>{column.guitarNumber}</small>}
                              </span>
                            ) : column.label}
                            {sortColumn === column.sortable ? (
                              <span aria-hidden="true">{sortOrder === "asc" ? "▲" : "▼"}</span>
                            ) : null}
                        </button>
                      ))}
                  </div>

                  <div
                    className="text-center text-[10px] text-white font-bold rounded-b-md bg-[#000000]/60 cursor-pointer"
                    onClick={toggleOptions}
                  >
                    {optStatus ? "HIDE OPTIONS" : "SHOW OPTIONS"}
                  </div>
                </div>
              </div>
            ) : null}

            {!optStatus ? (
              <ul
                className={`min-h-0 flex-1 z-0 ${
                  isTabletColumnLimited ? "pb-4" : "pb-6"
                } mt-2`}
              >
                <DashList2Items
                  sortColumn={sortColumn}
                  sortOrder={sortOrder}
                  songs={displaySongs}
                  hasAnySongs={songs.length > 0}
                  isLoading={!songsLoaded}
                  visibleColumns={orderedVisibleColumns}
                  gridTemplateColumns={listGridTemplateColumns}
                  offlineMode={offlineInfo.offlineMode}
                  onSongsChanged={loadSongs}
                />
              </ul>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}

export default DashList2;

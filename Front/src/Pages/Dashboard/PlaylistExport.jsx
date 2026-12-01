/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
import { FaListUl, FaMusic, FaPen, FaPlus, FaSearch, FaSpotify, FaYoutube } from "react-icons/fa";

import { startYouTubeLoginPopup } from "./youtubeAuth";
import { startSpotifyLogin, startSpotifyPlaylistPopup } from "./spotifyAuth";
import { formatDisplayDate } from "../../Tools/dateFormat";

export default function PlaylistExport({
  visibleSongs = [],
  isMobileLayout = false,
  librarySongs = visibleSongs,
  setlists = [],
  workspace = false,
}) {
  const [source, setSource] = useState(null);
  const [setlistQuery, setSetlistQuery] = useState("");
  const [songQuery, setSongQuery] = useState("");
  const [visibility, setVisibility] = useState("private");
  const [description, setDescription] = useState("");
  const songsBySetlist = useMemo(() => {
    const grouped = new Map();
    for (const song of librarySongs) {
      for (const tag of new Set((song.setlist || []).map((name) => name.trim().toLowerCase()))) {
        if (!grouped.has(tag)) grouped.set(tag, []);
        grouped.get(tag).push(song);
      }
    }
    return grouped;
  }, [librarySongs]);
  const songs = workspace && source !== null ? songsBySetlist.get(source.trim().toLowerCase()) || [] : visibleSongs;
  const disabled = !songs.length;

  const defaultName = useMemo(() => {
    const date = formatDisplayDate(new Date());
    const count = visibleSongs?.length || 0;
    return `Sustenido • ${count} músicas • ${date}`;
  }, [visibleSongs]);

  const [mode, setMode] = useState("idle"); // idle | naming | working
  const [provider, setProvider] = useState(workspace ? "spotify" : null);
  const [playlistName, setPlaylistName] = useState(defaultName);
  const [statusLine, setStatusLine] = useState("");
  const [playlistUrl, setPlaylistUrl] = useState("");

  function goToNaming(nextProvider) {
    setProvider(nextProvider);
    setPlaylistName(defaultName);
    setStatusLine("");
    setMode("naming");
  }

  function cancelNaming() {
    setProvider(null);
    setStatusLine("");
    setMode("idle");
  }

  async function confirmAndStart() {
    const name = String(playlistName || "").trim();
    if (!name || disabled || !provider || mode === "working") return;

    // console.log("[PLAYLIST_EXPORT] start", {
    //   provider,
    //   songs: visibleSongs?.length || 0,
    //   name,
    // });
    // console.log("[PLAYLIST_EXPORT] current location", {
    //   href: window.location.href,
    //   pathname: window.location.pathname,
    //   search: window.location.search,
    // });

    setMode("working");
    setStatusLine("");
    setPlaylistUrl("");

    if (workspace && provider === "spotify") {
      setStatusLine("Aguardando autorização e correspondência no Spotify…");
      try {
        const result = await startSpotifyPlaylistPopup({ name, songs, description, visibility });
        setStatusLine(`Playlist criada. Adicionadas: ${result.added}. Não encontradas: ${result.notFound}.`);
        setPlaylistUrl(result.url || "");
      } catch (error) {
        setStatusLine(`Falha no Spotify: ${error.message}`);
      } finally {
        setMode("idle");
      }
      return;
    }

    // ======================
    // SPOTIFY (já existente)
    // ======================
    if (provider === "spotify") {
      sessionStorage.setItem("spotify_playlist_name", name);
      sessionStorage.setItem(
        "spotify_playlist_songs",
        JSON.stringify(songs),
      );

      setStatusLine("Redirecionando para o Spotify…");
      try {
        await startSpotifyLogin();
      } catch (error) {
        setStatusLine(`Falha ao conectar com Spotify: ${error.message}`);
        setMode("idle");
      }
      return;
    }

    // ======================
    // YOUTUBE (NOVO: backend)
    // ======================
    if (provider === "youtube") {
      console.group("[YT EXPORT] pre-redirect snapshot");
      // console.log("songs visible", {
      //   count: (visibleSongs || []).length,
      //   sample: (visibleSongs || []).slice(0, 1),
      // });
      // console.log("defaultName", defaultName);
      // console.log("playlistName", name);
      // console.log("token keys", {
      //   accessToken: !!localStorage.getItem("accessToken"),
      //   access_token: !!localStorage.getItem("access_token"),
      //   jwt: !!localStorage.getItem("jwt"),
      //   token: !!localStorage.getItem("token"),
      // });
      console.groupEnd();

      // ✅ salva igual ao Spotify (pra sobreviver ao redirect OAuth)
      sessionStorage.setItem("youtube_playlist_name", name);
      sessionStorage.setItem(
        "youtube_playlist_songs",
        JSON.stringify(songs),
      );
      if (workspace) sessionStorage.setItem("youtube_playlist_options", JSON.stringify({ description, visibility }));
      else sessionStorage.removeItem("youtube_playlist_options");

      setStatusLine("Abrindo login do YouTube (popup)…");

      try {
        const result = await startYouTubeLoginPopup({
          // IMPORTANT: return to a page that mounts this component in the popup.
          // Now using dedicated /yt/done route for popup completion.
          returnTo: "/yt/done",
        });

        setStatusLine(
          `✅ Playlist criada! Itens adicionados: ${
            result?.added ?? "?"
          } • Não encontrados: ${result?.notFound ?? 0}`,
        );
        sessionStorage.removeItem("youtube_playlist_name");
        sessionStorage.removeItem("youtube_playlist_songs");
        sessionStorage.removeItem("youtube_playlist_options");
        if (workspace && result?.playlistId) setPlaylistUrl(`https://www.youtube.com/playlist?list=${encodeURIComponent(result.playlistId)}`);
        sessionStorage.removeItem("yt_export_attempted");
        setMode("idle");
      } catch (e) {
        sessionStorage.removeItem("youtube_playlist_options");
        console.error("[YT EXPORT] popup auth failed", e);
        setMode("idle");
        setStatusLine(`❌ Falha no login do YouTube: ${e?.message || "erro"}`);
      }
      return;
    }
  }

  const providerLabel =
    provider === "spotify"
      ? "Spotify"
      : provider === "youtube"
        ? "YouTube"
        : "";

  if (workspace) {
    const working = mode === "working";
    const filter = (value, query) => String(value || "").toLowerCase().includes(query.trim().toLowerCase());
    const displayedSongs = songs.filter((song) => filter(`${song.song || ""} ${song.artist || ""}`, songQuery));
    const field = "w-full rounded-lg border border-black/15 bg-white/60 px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-600";
    const selectSource = (value) => {
      setSource(value);
      setPlaylistName(value || defaultName);
      setSongQuery("");
      setStatusLine("");
      setPlaylistUrl("");
    };
    return (
      <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(11rem,23%)_minmax(0,1fr)]">
        <aside className="neuphormism-b min-w-0 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase"><FaListUl /> Setlists</h2>
            <button type="button" disabled={working} className="neuphormism-b-btn flex items-center gap-2 px-3 py-2 text-xs font-bold" onClick={() => {
              selectSource(null);
              setDescription("");
              setVisibility("private");
            }}><FaPlus /> New playlist</button>
          </div>
          <label className="relative mt-4 block">
            <FaSearch aria-hidden="true" className="absolute left-3 top-3 text-gray-500" />
            <input type="search" className={`${field} pl-9`} aria-label="Search setlists" placeholder="Search setlists…" value={setlistQuery} onChange={(event) => setSetlistQuery(event.target.value)} />
          </label>
          <div className="mt-3 max-h-80 overflow-y-auto rounded-lg border border-black/10">
            {[null, ...setlists.filter((tag) => filter(tag, setlistQuery))].map((tag) => (
              <button key={tag === null ? "current-view" : `setlist:${tag}`} type="button" disabled={working} aria-pressed={source === tag}
                className={`flex w-full items-center justify-between gap-2 border-b border-black/5 px-3 py-3 text-left text-sm last:border-b-0 ${source === tag ? "bg-amber-100 font-bold" : "hover:bg-white/70"}`}
                onClick={() => selectSource(tag)}>
                <span className="min-w-0 break-words">{tag ?? "Current library view"}</span>
                <span className="shrink-0 text-xs text-gray-600">{tag === null ? visibleSongs.length : songsBySetlist.get(tag.trim().toLowerCase())?.length || 0} songs</span>
              </button>
            ))}
          </div>
        </aside>
        <section className="neuphormism-b min-w-0 p-4">
          <h2 className="flex items-center gap-2 text-base font-bold"><FaMusic /> Create a playlist</h2>
          <p className="mt-1 text-sm text-gray-600">{songs.length} songs in {source ?? "the current library view"}</p>
          <div className="my-4 grid grid-cols-2 gap-3" aria-label="Streaming platform">
            {[["spotify", "Spotify", FaSpotify, "text-[#1DB954]"], ["youtube", "YouTube", FaYoutube, "text-red-600"]].map(([key, label, Icon, color]) => (
              <button key={key} type="button" disabled={working} aria-pressed={provider === key} onClick={() => { setProvider(key); setStatusLine(""); setPlaylistUrl(""); }}
                className={`flex min-h-16 items-center justify-center gap-2 rounded-xl border px-2 text-base font-bold shadow-sm ${provider === key ? "border-amber-600 bg-amber-50" : "border-black/10 bg-white/55"}`}>
                <Icon className={`text-2xl ${color}`} /> {label}
              </button>
            ))}
          </div>
          <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1.55fr)_minmax(14rem,1fr)]">
            <section className="min-w-0 rounded-xl border border-black/10 bg-white/40 p-3">
              <h3 className="text-sm font-bold">Tracks</h3>
              <p className="mt-1 text-xs text-gray-600">Tracks are matched by title and artist after authorization.</p>
              <input type="search" className={`${field} my-3`} aria-label="Search songs" placeholder="Search songs…" value={songQuery} onChange={(event) => setSongQuery(event.target.value)} />
              <div className="max-h-80 overflow-auto rounded-lg border border-black/10">
                <table className="w-full table-fixed text-left text-sm">
                  <thead className="sticky top-0 bg-[#e9e9e9] text-xs uppercase"><tr><th scope="col" className="px-2 py-2">Song</th><th scope="col" className="px-2 py-2">Artist</th></tr></thead>
                  <tbody>{displayedSongs.map((song, index) => (
                    <tr key={`${song._id || song.song}:${index}`} className="border-b border-black/5 last:border-b-0">
                      <td className="break-words px-2 py-2 font-semibold">{song.song || "Untitled"}</td>
                      <td className="break-words px-2 py-2 text-gray-700">{song.artist || "Unknown artist"}</td>
                    </tr>
                  ))}{!displayedSongs.length && <tr><td colSpan={2} className="p-3 text-gray-600">No songs found.</td></tr>}</tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-gray-600">{displayedSongs.length} of {songs.length} songs</p>
            </section>
            <form className="flex min-w-0 flex-col gap-3 rounded-xl border border-black/10 bg-white/40 p-3" onSubmit={(event) => { event.preventDefault(); confirmAndStart(); }}>
              <h3 className="flex items-center gap-2 text-sm font-bold"><FaPen /> Playlist details</h3>
              <label className="flex flex-col gap-1 text-xs font-semibold">Playlist name<input required disabled={working} className={field} value={playlistName} onChange={(event) => setPlaylistName(event.target.value)} /></label>
              <label className="flex flex-col gap-1 text-xs font-semibold">Description<textarea disabled={working} className={field} rows={3} maxLength={300} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
              <label className="flex flex-col gap-1 text-xs font-semibold">Visibility<select disabled={working} className={field} value={visibility} onChange={(event) => setVisibility(event.target.value)}><option value="private">Private</option><option value="public">Public</option></select></label>
              <button type="submit" disabled={working || disabled || !playlistName.trim()} className="mt-auto rounded-lg bg-[goldenrod] px-3 py-3 text-sm font-bold disabled:opacity-50">Create on {providerLabel} · {songs.length}</button>
              {statusLine && <p role="status" className="text-xs text-gray-700">{statusLine}</p>}
              {playlistUrl && <a className="text-xs font-semibold underline" target="_blank" rel="noreferrer" href={playlistUrl}>Open playlist</a>}
            </form>
          </div>
        </section>
      </div>
    );
  }

  return (
    <section className={isMobileLayout ? "rounded-[18px] border border-black/5 bg-white/55 p-3 shadow-[0_10px_28px_rgba(0,0,0,0.06)]" : "neuphormism-b p-4"}>
      <div className="flex flex-col">
        <div className={`flex flex-wrap items-start justify-between gap-3 ${isMobileLayout ? "text-center" : ""}`}>
          <div className={isMobileLayout ? "min-w-0 flex-1" : ""}>
            <h1 className={`${isMobileLayout ? "text-xs" : "text-sm"} font-bold uppercase`}>Playlists</h1>
            <p className="mt-1 text-[11px] font-semibold text-gray-500">
              Create a playlist with the visible songs.
            </p>
          </div>
          <div className="rounded-full bg-black/5 px-3 py-1 text-[11px] font-bold text-gray-600">
            {visibleSongs?.length || 0} songs
          </div>
        </div>

        {mode === "idle" && (
          <>
            {!!statusLine && (
              <p className="mt-3 text-[11px] text-gray-500">{statusLine}</p>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => goToNaming("spotify")}
                disabled={disabled}
                className={`${isMobileLayout ? "min-h-24 flex-col rounded-[14px] border border-black/5 bg-white/80 shadow-[0_6px_16px_rgba(0,0,0,0.05)]" : "neuphormism-b-btn rounded-lg"} flex items-center justify-center gap-2 px-3 py-3 text-sm font-bold transition-transform
                  ${
                    disabled
                      ? "bg-gray-400 cursor-not-allowed text-black opacity-60"
                      : "border text-black hover:bg-[goldenrod] hover:border-[goldenrod] active:scale-95"
                  }`}
              >
                <FaSpotify className={isMobileLayout ? "text-3xl text-[#1DB954]" : "text-lg text-[#1DB954]"} />
                Spotify
              </button>

              <button
                type="button"
                onClick={() => goToNaming("youtube")}
                disabled={disabled}
                className={`${isMobileLayout ? "min-h-24 flex-col rounded-[14px] border border-black/5 bg-white/80 shadow-[0_6px_16px_rgba(0,0,0,0.05)]" : "neuphormism-b-btn rounded-lg"} flex items-center justify-center gap-2 px-3 py-3 text-sm font-bold transition-transform
                  ${
                    disabled
                      ? "bg-gray-400 cursor-not-allowed text-black opacity-60"
                      : "border text-black hover:bg-[goldenrod] hover:border-[goldenrod] active:scale-95"
                  }`}
              >
                <FaYoutube className={isMobileLayout ? "text-3xl text-[#FF0000]" : "text-lg text-[#FF0000]"} />
                YouTube
              </button>
            </div>
          </>
        )}

        {mode === "naming" && (
          <>
            <div className="flex items-center gap-2 mb-2">
              {provider === "spotify" ? (
                <FaSpotify className="text-lg text-gray-500" />
              ) : (
                <FaYoutube className="text-lg text-gray-500" />
              )}
              <h2 className="text-gray-500 font-bold text-sm">
                Nome da playlist ({providerLabel})
              </h2>
            </div>

            <input
              autoFocus
              value={playlistName}
              onChange={(e) => setPlaylistName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") cancelNaming();
                if (e.key === "Enter") confirmAndStart();
              }}
              className={`w-full mt-1 mb-3 px-3 text-[16px] outline-none focus:border-[goldenrod] ${isMobileLayout ? "min-h-12 rounded-xl border border-black/10 bg-white/80 text-gray-800" : "py-1 text-sm rounded-md bg-transparent border border-gray-500 text-gray-500"}`}
            />

            <div className={`flex gap-2 justify-end ${isMobileLayout ? "pt-1" : ""}`}>
              <button
                type="button"
                onClick={cancelNaming}
                className={`flex items-center justify-center gap-2 w-32 text-sm ${isMobileLayout ? "min-h-11 rounded-xl border border-black/10 bg-white text-gray-700" : "h-10 rounded-md border border-red-500 text-red-400 hover:text-white hover:bg-red-500"}`}
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={confirmAndStart}
                disabled={!String(playlistName || "").trim()}
                className={`flex items-center justify-center gap-2 w-32 h-11 rounded-xl font-semibold transition-transform text-sm
                  ${
                    String(playlistName || "").trim()
                      ? "bg-[goldenrod] text-black active:scale-95"
                      : "bg-gray-500 text-white cursor-not-allowed"
                  }`}
              >
                {provider === "spotify" ? (
                  <>
                    <FaSpotify className="text-lg" /> Criar
                  </>
                ) : (
                  <>
                    <FaYoutube className="text-lg" /> Criar
                  </>
                )}
              </button>
            </div>
          </>
        )}

        {mode === "working" && (
          <>
            <div className="flex items-center gap-2 mb-2">
              {provider === "spotify" ? (
                <FaSpotify className="text-lg text-[#9ca3af]" />
              ) : (
                <FaYoutube className="text-lg text-[#9ca3af]" />
              )}
              <h2 className="text-gray-600 font-bold text-sm">Processando…</h2>
            </div>

            <p className="text-gray-600 text-[11px]">
              {statusLine || "Executando… veja o console para detalhes."}
            </p>

            <div className="pt-3 text-[10px] text-gray-600">
              Criando playlist:{" "}
              <span className="text-gray-300">{playlistName}</span>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

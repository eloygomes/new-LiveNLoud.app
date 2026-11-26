export const MACHINE_PROFILES = [
  { id: "tr808", name: "Analog Eight", inspiredBy: "TR-808", engine: "synthesis", accent: "#ef3d20", label: "#ff765f", secondary: "#ffe77a", panel: "#191a18", ink: "#f8f5ec", stepColors: ["#f05235", "#ff9441", "#ffe77a", "#f8f5ec"] },
  { id: "lm1", name: "First Digital", inspiredBy: "LM-1", engine: "sample-ready", accent: "#c63b42", label: "#741923", secondary: "#f4d9ae", panel: "#d7c9ad", ink: "#231f1a", stepColors: ["#942934", "#7d4718", "#5d5520", "#302720"] },
  { id: "tr909", name: "Nine Circuit", inspiredBy: "TR-909", engine: "hybrid", accent: "#ed6a2c", label: "#812b00", secondary: "#d8d3c7", panel: "#e5e7e5", ink: "#404846", stepColors: ["#a83221", "#9c4d19", "#36635d", "#404846"] },
  { id: "linndrum", name: "Velvet Digital", inspiredBy: "LinnDrum", engine: "sample-ready", accent: "#a9343d", label: "#ffb19a", secondary: "#d8bd82", panel: "#4a302d", ink: "#fff7e5", stepColors: ["#ff9d86", "#f2bd83", "#e7ce83", "#fff7e5"] },
  { id: "dmx", name: "Midnight DM", inspiredBy: "DMX", engine: "sample-ready", accent: "#e6d34a", label: "#e6d34a", secondary: "#f3e9a1", panel: "#161819", ink: "#f8f4dc", stepColors: ["#ffe44c", "#ff9d4f", "#b4db94", "#f8f4dc"] },
  { id: "cr78", name: "Compu Rhythm", inspiredBy: "CR-78", engine: "synthesis", accent: "#dc6b36", label: "#fff0d8", secondary: "#d8c9a4", panel: "#65564d", ink: "#fff8e7", stepColors: ["#ffb178", "#ffca91", "#ffe2a7", "#fff8e7"] },
  { id: "sp1200", name: "Twelve Hundred", inspiredBy: "SP-12/1200", engine: "sample-ready", accent: "#ed9e34", label: "#ffe0ae", secondary: "#d8e5ea", panel: "#55565b", ink: "#f7f7f4", stepColors: ["#ffc280", "#f0d98f", "#b9e5d9", "#f7f7f4"] },
  { id: "tr727", name: "Latin Seven", inspiredBy: "TR-727", engine: "sample-ready", accent: "#f0843d", label: "#803700", secondary: "#cbc7a9", panel: "#f4f0e7", ink: "#24231f", stepColors: ["#a6441b", "#8d6018", "#53633a", "#24231f"] },
  { id: "sr16", name: "Studio Sixteen", inspiredBy: "SR-16", engine: "sample-ready", accent: "#54a9c6", label: "#83ddf5", secondary: "#9bd9e7", panel: "#263237", ink: "#eefaff", stepColors: ["#64c5e4", "#83ddf5", "#a9dcb0", "#eefaff"] },
  { id: "dr55", name: "Doctor Rhythm", inspiredBy: "DR-55", engine: "synthesis", accent: "#df3b32", label: "#ff8b81", secondary: "#e8d8c0", panel: "#2d2e2d", ink: "#f8f2e8", stepColors: ["#ff7769", "#ffac82", "#f4d597", "#f8f2e8"] },
  { id: "custom", name: "Custom Kit", inspiredBy: "Your samples", engine: "samples", accent: "#18a999", label: "#63e5c6", secondary: "#8ee0cb", panel: "#143d3a", ink: "#ecfffa", stepColors: ["#63e5c6", "#83d9ef", "#cde18e", "#ecfffa"] },
];

export const MACHINE_SOUND_PROFILES = {
  tr808: { filter: 15500, drive: 0.08, kickNote: "C1", kickDecay: 0.62, kickOctaves: 8, snareDecay: 0.19, hatDecay: 0.055, openDecay: 0.48, cymbalDecay: 0.95, pitch: 0 },
  lm1: { filter: 9200, drive: 0.16, kickNote: "D1", kickDecay: 0.22, kickOctaves: 3.5, snareDecay: 0.12, hatDecay: 0.038, openDecay: 0.25, cymbalDecay: 0.58, pitch: -1 },
  tr909: { filter: 17500, drive: 0.2, kickNote: "D1", kickDecay: 0.4, kickOctaves: 5, snareDecay: 0.14, hatDecay: 0.035, openDecay: 0.31, cymbalDecay: 0.78, pitch: 1 },
  linndrum: { filter: 11500, drive: 0.12, kickNote: "D1", kickDecay: 0.28, kickOctaves: 3, snareDecay: 0.16, hatDecay: 0.045, openDecay: 0.3, cymbalDecay: 0.68, pitch: 0 },
  dmx: { filter: 8200, drive: 0.23, kickNote: "C#1", kickDecay: 0.26, kickOctaves: 2.8, snareDecay: 0.2, hatDecay: 0.05, openDecay: 0.27, cymbalDecay: 0.55, pitch: -2 },
  cr78: { filter: 7200, drive: 0.05, kickNote: "E1", kickDecay: 0.18, kickOctaves: 2.2, snareDecay: 0.1, hatDecay: 0.025, openDecay: 0.18, cymbalDecay: 0.42, pitch: 2 },
  sp1200: { filter: 6400, drive: 0.3, kickNote: "C1", kickDecay: 0.3, kickOctaves: 3, snareDecay: 0.15, hatDecay: 0.045, openDecay: 0.24, cymbalDecay: 0.5, pitch: -3 },
  tr727: { filter: 12800, drive: 0.09, kickNote: "F1", kickDecay: 0.19, kickOctaves: 2, snareDecay: 0.11, hatDecay: 0.035, openDecay: 0.2, cymbalDecay: 0.48, pitch: 3 },
  sr16: { filter: 18000, drive: 0.04, kickNote: "D1", kickDecay: 0.32, kickOctaves: 2.6, snareDecay: 0.22, hatDecay: 0.04, openDecay: 0.35, cymbalDecay: 1.05, pitch: 0 },
  dr55: { filter: 5600, drive: 0.14, kickNote: "F1", kickDecay: 0.14, kickOctaves: 2, snareDecay: 0.08, hatDecay: 0.022, openDecay: 0.12, cymbalDecay: 0.3, pitch: 4 },
  custom: { filter: 19000, drive: 0, kickNote: "C1", kickDecay: 0.4, kickOctaves: 4, snareDecay: 0.16, hatDecay: 0.04, openDecay: 0.3, cymbalDecay: 0.7, pitch: 0 },
};

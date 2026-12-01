import { GiDrumKit, GiGuitar, GiGuitarBassHead, GiMicrophone, GiPianoKeys } from "react-icons/gi";

export const dashboardInstruments = [
  { key: "guitar01", label: "G1", modalLabel: "Guitar 1", icon: GiGuitar, guitarNumber: 1 },
  { key: "guitar02", label: "G2", modalLabel: "Guitar 2", icon: GiGuitar, guitarNumber: 2 },
  { key: "bass", label: "B", modalLabel: "Bass", icon: GiGuitarBassHead },
  { key: "keys", label: "K", modalLabel: "Keys", icon: GiPianoKeys },
  { key: "drums", label: "D", modalLabel: "Drums", icon: GiDrumKit },
  { key: "voice", label: "V", modalLabel: "Vocals", icon: GiMicrophone },
];

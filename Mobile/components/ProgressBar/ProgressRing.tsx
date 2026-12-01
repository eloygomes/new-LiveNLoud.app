import { Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

export default function ProgressRing({ progress, label }: { progress?: number | string; label: string }) {
  const size = 36;
  const strokeWidth = 3;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeProgress = Math.round(Math.max(0, Math.min(100, Number(progress) || 0)));
  const strokeDashoffset = circumference - (safeProgress / 100) * circumference;

  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: safeProgress }} style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
    <Svg style={{ position: "absolute" }} width={size} height={size}>
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke="#d7d7d7"
        strokeWidth={strokeWidth}
        fill="none"
      />
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke="#daa520"
        strokeWidth={strokeWidth}
        fill="none"
        strokeDasharray={`${circumference} ${circumference}`}
        strokeDashoffset={strokeDashoffset}
        strokeLinecap="round"
        rotation="-90"
        origin={`${size / 2}, ${size / 2}`}
      />
    </Svg>
    <Text style={{ color: "#222", fontSize: 9, fontWeight: "700" }}>{safeProgress}%</Text>
    </View>
  );
}

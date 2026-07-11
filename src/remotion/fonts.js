import { loadFont as loadMontserrat } from "@remotion/google-fonts/Montserrat";
import { loadFont as loadPoppins } from "@remotion/google-fonts/Poppins";
import { loadFont as loadBebasNeue } from "@remotion/google-fonts/BebasNeue";
import { loadFont as loadAnton } from "@remotion/google-fonts/Anton";
import { loadFont as loadOswald } from "@remotion/google-fonts/Oswald";
import { loadFont as loadRoboto } from "@remotion/google-fonts/Roboto";
import { DEFAULT_SUBTITLE_FONT } from "@/lib/constants";

const { fontFamily: montserrat } = loadMontserrat();
const { fontFamily: poppins } = loadPoppins();
const { fontFamily: bebas } = loadBebasNeue();
const { fontFamily: anton } = loadAnton();
const { fontFamily: oswald } = loadOswald();
const { fontFamily: roboto } = loadRoboto();

const FONT_FAMILIES = {
  montserrat,
  poppins,
  bebas,
  anton,
  oswald,
  roboto,
};

export function getSubtitleFontFamily(fontId) {
  return FONT_FAMILIES[fontId] ?? FONT_FAMILIES[DEFAULT_SUBTITLE_FONT];
}

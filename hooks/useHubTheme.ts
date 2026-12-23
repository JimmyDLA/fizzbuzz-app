import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import { colorThemeFromStore, hubThemeTokens } from "../utils/hubTheme";

/** Reads the same Settings / Mode Select `lobby.theme` store. */
export function useHubTheme() {
  const theme = useSelector((state: RootState) => state.lobby.theme);
  return hubThemeTokens(colorThemeFromStore(theme));
}

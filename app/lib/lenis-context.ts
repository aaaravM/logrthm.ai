import type Lenis from "lenis";
import { createContext, useContext } from "react";

export const LenisContext = createContext<Lenis | null>(null);
/** The smooth-scroll instance, or null on touch / reduced motion. */
export const useLenis = () => useContext(LenisContext);

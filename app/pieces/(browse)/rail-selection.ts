import { createContext, type RefObject } from "react";

export const RailSelection = createContext<RefObject<string | undefined> | null>(null);

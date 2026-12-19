import { clsx, type ClassValue } from "clsx";

/** Join class names, skipping falsy ones. */
export const cn = (...classes: ClassValue[]) => clsx(classes);

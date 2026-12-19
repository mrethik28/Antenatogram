import { createContext, use } from "react";

export interface ToastApi {
  /** Show a short confirmation, e.g. "Reading saved". */
  show: (message: string) => void;
}

export const ToastContext = createContext<ToastApi>({ show: () => undefined });

export const useToast = () => use(ToastContext);

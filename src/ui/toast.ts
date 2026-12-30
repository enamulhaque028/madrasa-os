import { createContext, useContext } from 'react'
export type ToastKind = 'ok' | 'bad'
export const ToastContext = createContext<(text: string, kind?: ToastKind) => void>(() => {})
export const useToast = () => useContext(ToastContext)

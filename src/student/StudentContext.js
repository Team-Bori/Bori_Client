import { createContext, useContext } from 'react'

export const StudentCtx = createContext(null)
export const useStudent = () => useContext(StudentCtx)

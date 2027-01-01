import { createContext, useContext } from 'react';

/** Termine und Aufgaben für den Kalender beim Aussuchen eines Datums: Man sieht, was an dem Tag schon ist */
const Plan = createContext({ events: [], tasks: [] });
export const PlanProvider = Plan.Provider;
export const usePlan = () => useContext(Plan);

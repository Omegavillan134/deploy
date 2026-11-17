"use client";

import { createContext } from "react";

export const DashboardRole = createContext<"STUDENT" | "TEACHER" | "ADMIN" | null>(null);

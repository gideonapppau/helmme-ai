"use client";
import { createAuthClient } from "better-auth/react";
export const authClient = createAuthClient();

/** Only ever go back to a page of our own. */
export const safeNext = (next: string | null) => (next && /^\/(?![/\\])/.test(next) ? next : "/");

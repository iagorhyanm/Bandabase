// Tipos para shared/v2.js (as regras ficam no .js, usado também pelo servidor).
import type { Month, State, Settings, Tag, Role } from "../src/data/types";
type S = Omit<State, "meId"> & { meId?: string };
export class OpError extends Error { status: number; constructor(status: number, message: string); }
export function token(n?: number): string;
export function uid(): string;
export const PART_KINDS: [string, string, string][];
export function defaultSettings(): Settings;
export function defaultTags(): Tag[];
export function defaultRoles(): Role[];
export function emptyState(first: { id: string; name: string } | null): S;
export function isStaff(s: S, id: string): boolean;
export function nextMonth(ym: string, n?: number): string;
export function ymOf(d?: Date): string;
export function deadlineOf(s: S, ym: string): string;
export function month(s: S, ym: string): Month;
export const OPS: Record<string, (s: S, me: string, args: any) => S>;
export function runOp(s: S, staffId: string, op: string, args?: Record<string, unknown>): S;
export function findLink(s: S, tk: string): unknown;
type R = { state?: State; result: any };
export const LINK: Record<"info" | "enter" | "unavailable" | "answer" | "going", (s: S, tk: string, args?: any) => R>;
export function isInScaleNear(s: S, date: string, pid: string): boolean;
export function linkFiles(s: S, tk: string): Set<string>;

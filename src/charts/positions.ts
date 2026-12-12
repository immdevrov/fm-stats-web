import type { Player } from "../types/types";
import {
  AttackingMidfielder,
  CentralDefender,
  CentralMidfielder,
  Fullback,
  Striker,
  Winger,
} from "../roles";

export type ChartRole = "CD" | "FB" | "MID" | "AM" | "W" | "ST";

export interface ChartRoleInfo {
  key: ChartRole;
  label: string;
  RoleClass: { isRole(player: Player): boolean };
}

export const CHART_ROLES: ChartRoleInfo[] = [
  { key: "CD", label: "Central defender", RoleClass: CentralDefender },
  { key: "FB", label: "Full-back / wing-back", RoleClass: Fullback },
  { key: "MID", label: "Defensive / central mid", RoleClass: CentralMidfielder },
  { key: "AM", label: "Attacking mid", RoleClass: AttackingMidfielder },
  { key: "W", label: "Winger", RoleClass: Winger },
  { key: "ST", label: "Striker", RoleClass: Striker },
];

export function matchesRoles(player: Player, roles: ChartRole[]): boolean {
  return CHART_ROLES.some(
    (info) => roles.includes(info.key) && info.RoleClass.isRole(player)
  );
}

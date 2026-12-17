import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { isFeatureEnabled, type FeatureKey } from "@/config/features";
import useCurrentUser from "@/hooks/useCurrentUser";
import { canAccess } from "@/types/user";

interface FeatureRouteProps {
  feature: FeatureKey;
  /** Where to send the user when the feature is off (the area's dashboard). */
  fallback: string;
  children: ReactNode;
}

/**
 * Renders the page only when its feature is switched on in config/features.ts
 * and, for admin pages, the signed-in account may open it (Accounts › Roles & access).
 */
export function FeatureRoute({ feature, fallback, children }: FeatureRouteProps) {
  const user = useCurrentUser((s) => s.user);
  if (!isFeatureEnabled(feature)) return <Navigate to={fallback} replace />;
  if (feature.startsWith("admin.") && !canAccess(user, feature)) return <Navigate to={fallback} replace />;
  return children;
}

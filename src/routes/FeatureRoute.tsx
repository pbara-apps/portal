import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { isFeatureEnabled, type FeatureKey } from "@/config/features";

interface FeatureRouteProps {
  feature: FeatureKey;
  /** Where to send the user when the feature is off (the area's dashboard). */
  fallback: string;
  children: ReactNode;
}

/** Renders the page only when its feature is switched on in config/features.ts. */
export function FeatureRoute({ feature, fallback, children }: FeatureRouteProps) {
  if (!isFeatureEnabled(feature)) return <Navigate to={fallback} replace />;
  return children;
}

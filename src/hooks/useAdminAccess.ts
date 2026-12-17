import { isFeatureEnabled, type FeatureKey } from "@/config/features";
import useCurrentUser from "@/hooks/useCurrentUser";
import { canAccess } from "@/types/user";

/** Whether an admin page is switched on and the signed-in account may open it. */
export function useAdminAccess() {
  const user = useCurrentUser((s) => s.user);
  return (feature: FeatureKey) => isFeatureEnabled(feature) && canAccess(user, feature);
}

import { UserProfile } from "@/contexts/AuthContext";

/**
 * Returns the home route for a given role.
 * Used after login and when redirecting unauthorized users
 * back to their appropriate landing page.
 */
export function getRoleHomeRoute(role: UserProfile["role"]): string {
    switch (role) {
        case "Main-Contractor":
            return "/dashboard";
        case "Project Coordinator":
            return "/dashboard";
        case "Sub-Contractor":
            return "/daily-logs";
        case "Client":
            return "/client-updates";
        default:
            return "/dashboard";
    }
}

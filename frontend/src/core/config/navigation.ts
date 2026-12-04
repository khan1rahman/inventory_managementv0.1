export interface NavItemConfig {
  href: string;
  label: string;
  shortLabel: string;
  group: "operations" | "engineering";
  iconKey: "dashboard" | "inventory" | "issue" | "products" | "reports";
}

export const SIDEBAR_NAV_ITEMS: NavItemConfig[] = [
  {
    href: "/",
    label: "Dashboard",
    shortLabel: "Home",
    group: "operations",
    iconKey: "dashboard",
  },
  {
    href: "/inventory",
    label: "Inventory Master",
    shortLabel: "Stock",
    group: "operations",
    iconKey: "inventory",
  },
  {
    href: "/issue-out",
    label: "Material Issue Out",
    shortLabel: "Issue",
    group: "operations",
    iconKey: "issue",
  },
  {
    href: "/products",
    label: "Products & BOMs",
    shortLabel: "BOMs",
    group: "engineering",
    iconKey: "products",
  },
  {
    href: "/reports",
    label: "Monthly Reports",
    shortLabel: "Reports",
    group: "engineering",
    iconKey: "reports",
  },
];

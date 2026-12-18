export type Role = "owner_manager" | "cashier" | "stock_manager";
export const roleLabel: Record<Role, string> = {
  owner_manager: "Owner / Manager",
  cashier: "Cashier",
  stock_manager: "Stock Manager",
};
export const access: Record<Role, string[]> = {
  owner_manager: [
    "/dashboard", "/pos", "/sales", "/reports",
    "/inventory", "/transfers", "/customers",
    "/deliveries", "/losses", "/subscription", "/settings",
  ],
  cashier: ["/pos", "/sales", "/inventory"],
  stock_manager: ["/inventory", "/transfers", "/deliveries", "/losses"],
};
export const home: Record<Role, string> = {
  owner_manager: "/dashboard",
  cashier: "/pos",
  stock_manager: "/inventory",
};
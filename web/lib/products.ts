export type Uom = { u: string; price: number };
export type Product = {
  _id: string;
  sku: string;
  name: string;
  category: string;
  uoms: Uom[];
  minStock: number;
  stockByBranch: Record<string, number>;
  active: boolean;
};

// Kept hardcoded — frontend filter tabs. Can be derived from products later.
export const cats = ["All", "Cement", "Roofing", "Plumbing", "Paint", "Fixings", "Tools"];
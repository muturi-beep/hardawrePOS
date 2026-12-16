export type BranchId=string;
export const branches=[{id:"A",name:"Branch A",sub:"Main Yard"},{id:"B",name:"Branch B",sub:"Town Depot"},{id:"C",name:"Branch C",sub:"Industrial Road"}] as const;
export const revenue:Record<"A"|"B"|"C",number>={A:482300,B:271900,C:198400};
export const salesCount:Record<"A"|"B"|"C",number>={A:142,B:88,C:61};
export const shifts=[{branch:"A",cashier:"Wanjiru M.",register:"Reg 1",since:"07:58",cash:84200},{branch:"A",cashier:"Otieno K.",register:"Reg 2",since:"08:10",cash:61500},{branch:"B",cashier:"Faith N.",register:"Reg 1",since:"08:02",cash:47300},{branch:"C",cashier:"Brian S.",register:"Reg 1",since:"08:30",cash:29900}];
export const lowStock=[{sku:"CEM-50",name:"Portland Cement 50kg",unit:"bag",qty:{A:12,B:240,C:95},min:60},{sku:"PVC-12",name:'1/2" PVC Pressure Pipe 6m',unit:"pcs",qty:{A:8,B:31,C:4},min:20},{sku:"NAIL-4",name:'4" Steel Nails',unit:"kg",qty:{A:15,B:9,C:42},min:25},{sku:"PNT-20",name:"Weatherguard Paint 20L",unit:"tin",qty:{A:22,B:3,C:17},min:10}];
export const categories=[{name:"Cement & Concrete",pct:34},{name:"Roofing (Iron Sheets)",pct:26},{name:"Plumbing",pct:17},{name:"Paint & Finishes",pct:13},{name:"Hand Tools & Fixings",pct:10}];
export const kes=(n:number)=>"KES "+n.toLocaleString("en-KE");

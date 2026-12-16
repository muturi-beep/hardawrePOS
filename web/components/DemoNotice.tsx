"use client";
import {usePathname} from "next/navigation";
// Screens that are not connected to the database yet show sample data, so we say so.
export default function DemoNotice(){
  const p=usePathname();
  if(["/dashboard","/settings","/reports","/deliveries"].includes(p))return null;
  return <div className="mb-4 rounded-md bg-amber/15 px-4 py-2 text-sm font-medium text-amber-dark">Sample data: this screen is connected to the database in a later step.</div>;
}

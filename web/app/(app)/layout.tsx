"use client";
import Guard from "@/components/Guard";
import { BranchProvider } from "@/components/BranchProvider";
import { ProductsProvider } from "@/components/ProductsProvider";
import { StockProvider } from "@/components/StockProvider";
import { SubscriptionProvider } from "@/components/SubscriptionProvider";
import SubscriptionBanner from "@/components/SubscriptionBanner";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import DemoNotice from "@/components/DemoNotice";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Guard>
      <BranchProvider>
        <ProductsProvider>
          <StockProvider>
            <SubscriptionProvider>
              <div className="flex min-h-screen">
                <Sidebar />
                <div className="flex flex-1 flex-col">
                  <Topbar />
                  <main className="flex-1 p-6">
                    <SubscriptionBanner />
                    <DemoNotice />
                    {children}
                  </main>
                </div>
              </div>
            </SubscriptionProvider>
          </StockProvider>
        </ProductsProvider>
      </BranchProvider>
    </Guard>
  );
}
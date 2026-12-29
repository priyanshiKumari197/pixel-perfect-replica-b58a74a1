import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { FilePlus2, FileStack, LayoutDashboard, LogOut, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Brand, Guilloche } from "./brand";

export interface Account {
  email: string;
  isReviewer: boolean;
}

const LINK =
  "flex h-11 items-center gap-3 rounded-md px-3 text-[15px] transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-2 focus-visible:outline-sidebar-ring data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground [&_svg]:size-[18px]";

function SidebarContents({ account, onSignOut, onNavigate }: { account: Account; onSignOut: () => void; onNavigate?: () => void }) {
  const go = onNavigate ? { onClick: onNavigate } : {};
  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-sidebar text-sidebar-foreground">
      <Guilloche className="absolute -bottom-10 left-0 h-80 w-[640px] text-sidebar-ring opacity-15" />
      <Link to="/" className="px-5 py-6 text-sidebar-accent-foreground" {...go}>
        <Brand className="[&_rect]:fill-sidebar-accent" />
      </Link>
      <nav aria-label="Main" className="relative flex-1 space-y-1 px-3">
        {account.isReviewer && (
          <>
            <p className="px-3 pb-1.5 pt-2 text-[13px] text-sidebar-foreground/75">Reviewer</p>
            <Link to="/review" className={LINK} {...go}>
              <LayoutDashboard aria-hidden="true" />
              Review desk
            </Link>
            <p className="px-3 pb-1.5 pt-6 text-[13px] text-sidebar-foreground/75">Customer</p>
          </>
        )}
        <Link to="/applications" activeOptions={{ exact: true }} className={LINK} {...go}>
          <FileStack aria-hidden="true" />
          My applications
        </Link>
        <Link to="/applications/new" className={LINK} {...go}>
          <FilePlus2 aria-hidden="true" />
          New application
        </Link>
      </nav>
      <div className="relative border-t border-sidebar-border p-4">
        <p className="truncate text-sm text-sidebar-accent-foreground">{account.email}</p>
        <button
          type="button"
          onClick={onSignOut}
          className="mt-1 flex h-10 cursor-pointer items-center gap-2 rounded-md text-sm hover:text-sidebar-accent-foreground focus-visible:outline-2 focus-visible:outline-sidebar-ring"
        >
          <LogOut className="size-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  );
}

export function AppShell({ account, onSignOut, children }: { account: Account; onSignOut: () => void; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">
        <SidebarContents account={account} onSignOut={onSignOut} />
      </aside>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background px-4 lg:hidden">
        <Brand />
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon-lg" aria-label="Open menu">
              <Menu className="size-5!" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 border-0 bg-sidebar p-0 text-sidebar-foreground">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <SheetDescription className="sr-only">Pages and account</SheetDescription>
            <SidebarContents account={account} onSignOut={onSignOut} onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </header>
      <main className="mx-auto max-w-[1240px] px-4 py-7 sm:px-8 sm:py-9">{children}</main>
      <p className="mx-auto max-w-[1240px] px-4 pb-8 text-[13px] text-muted-foreground sm:px-8">
        Demo for Northmere Bank, a fictional bank. Use sample documents only. This is not a regulatory identity or anti-money-laundering check.
      </p>
    </div>
  );
}

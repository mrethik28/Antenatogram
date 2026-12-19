import * as Menu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, LogOut, UserRound } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { useAuth, useUser } from "../../auth/context.ts";
import { cn } from "../../lib/cn.ts";
import { Avatar } from "../ui/Avatar.tsx";

const itemClass =
  "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md px-3 text-[0.9375rem] text-ink outline-none data-[highlighted]:bg-subtle";

/** The signed-in user's menu: account settings and log-out. */
export function AccountMenu({ compact = false }: { compact?: boolean }) {
  const user = useUser();
  const { logout } = useAuth();
  const navigate = useNavigate();

  return (
    // Non-modal, as in the WAI-ARIA menu button pattern: the rest of the page stays in the
    // accessibility tree, and the menu closes when focus leaves it.
    <Menu.Root modal={false}>
      <Menu.Trigger
        className={cn(
          "flex items-center gap-2.5 rounded-md text-left hover:bg-subtle",
          compact ? "p-1" : "w-full p-2",
        )}
        // The compact button shows only initials, so it needs a label. The full one is named by
        // the text it shows, so what people see is what voice control and screen readers hear.
        aria-label={compact ? `Account menu for ${user.fullName}` : undefined}
      >
        <Avatar name={user.fullName} />
        {!compact && (
          <>
            <span className="min-w-0 flex-1">
              <span className="sr-only">Account menu: </span>
              <span className="block truncate text-sm font-medium text-ink">{user.fullName}</span>
              <span className="block truncate text-xs text-ink-muted capitalize">{user.role}</span>
            </span>
            <ChevronDown className="size-4 text-ink-muted" aria-hidden />
          </>
        )}
      </Menu.Trigger>
      {/* Rendered in place (no portal) so the menu stays inside its header or sidebar landmark. */}
      <Menu.Content
        align={compact ? "end" : "start"}
        side={compact ? "bottom" : "top"}
        sideOffset={6}
        className="z-50 min-w-60 rounded-lg border border-line bg-surface p-1.5 shadow-lg shadow-black/5"
      >
        <div className="px-3 py-2">
          <p className="truncate text-sm font-medium text-ink">{user.fullName}</p>
          <p className="truncate text-xs text-ink-muted">{user.email}</p>
        </div>
        <Menu.Separator className="my-1 h-px bg-line" />
        <Menu.Item asChild className={itemClass}>
          <Link to="/app/account">
            <UserRound className="size-4 text-ink-muted" aria-hidden />
            Account
          </Link>
        </Menu.Item>
        <Menu.Item
          className={itemClass}
          onSelect={async () => {
            await logout();
            navigate("/login", { replace: true });
          }}
        >
          <LogOut className="size-4 text-ink-muted" aria-hidden />
          Log out
        </Menu.Item>
      </Menu.Content>
    </Menu.Root>
  );
}

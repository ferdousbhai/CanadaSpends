import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Trans } from "@lingui/react/macro";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  useNavigation,
  type NavGroup,
  type NavLinkItem,
  type NavProps,
} from "../nav";

const topItem =
  "relative flex h-full items-center gap-1 text-[15px] whitespace-nowrap cursor-pointer transition-colors";

function topItemState(active: boolean) {
  return active
    ? "text-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-primary"
    : "text-charcoal-700 hover:text-foreground data-[state=open]:text-foreground";
}

function TopLink({ link }: { link: NavLinkItem }) {
  return (
    <Link href={link.href} className={cn(topItem, topItemState(link.active))}>
      {link.label}
    </Link>
  );
}

function MenuLink({ link }: { link: NavLinkItem }) {
  return (
    <DropdownMenu.Item asChild>
      <Link
        href={link.href}
        className={cn(
          "block px-3 py-1.5 text-[15px] outline-none data-[highlighted]:bg-linen-200/70",
          link.active && "text-primary",
        )}
      >
        {link.label}
      </Link>
    </DropdownMenu.Item>
  );
}

function TopMenu({
  label,
  active,
  className,
  children,
}: {
  label: React.ReactNode;
  active: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger className={cn(topItem, topItemState(active))}>
        {label}
        <ChevronDown className="size-3.5" aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={0}
          collisionPadding={16}
          className={cn(
            "z-200 border border-border bg-popover p-2 text-popover-foreground",
            className,
          )}
        >
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

const isActive = (group: NavGroup) => group.links.some((l) => l.active);

export default function DesktopNav(props: NavProps) {
  const nav = useNavigation(props);

  return (
    <nav className="hidden items-stretch gap-7 min-[1100px]:flex">
      <TopMenu
        label={<Trans>Budgets</Trans>}
        active={nav.budgets.some(isActive)}
        className="grid grid-cols-4 gap-x-4 p-4"
      >
        {nav.budgets.map((group) => (
          <DropdownMenu.Group key={group.label} className="min-w-40">
            <DropdownMenu.Label className="display px-3 pb-2 text-[15px]">
              {group.label}
            </DropdownMenu.Label>
            {group.links.map((link) => (
              <MenuLink key={link.href} link={link} />
            ))}
          </DropdownMenu.Group>
        ))}
      </TopMenu>
      <TopLink link={nav.compare} />
      <TopLink link={nav.outliers} />
      <TopLink link={nav.search} />
      {[nav.taxes, nav.firstNations].map((group) => (
        <TopMenu
          key={group.label}
          label={group.label}
          active={isActive(group)}
          className="min-w-44"
        >
          {group.links.map((link) => (
            <MenuLink key={link.href} link={link} />
          ))}
        </TopMenu>
      ))}
      <TopLink link={nav.about} />
      <a
        href={nav.language.href}
        hrefLang={nav.language.code}
        lang={nav.language.code}
        className={cn(topItem, topItemState(false))}
      >
        {nav.language.label}
      </a>
    </nav>
  );
}

import { type Dispatch, type SetStateAction } from "react";
import { useLingui } from "@lingui/react/macro";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  useNavigation,
  type NavGroup,
  type NavLinkItem,
  type NavProps,
} from "../nav";

interface MobileMenuButtonProps {
  isMenuOpen: boolean;
  setIsMenuOpen: Dispatch<SetStateAction<boolean>>;
}

export function MobileMenuButton({
  isMenuOpen,
  setIsMenuOpen,
}: MobileMenuButtonProps) {
  const { t } = useLingui();
  const Icon = isMenuOpen ? X : Menu;
  return (
    <button
      type="button"
      className="-mr-2 flex items-center px-2 min-[1100px]:hidden"
      aria-expanded={isMenuOpen}
      aria-label={isMenuOpen ? t`Close menu` : t`Open menu`}
      onClick={() => setIsMenuOpen(!isMenuOpen)}
    >
      <Icon className="size-6" aria-hidden="true" />
    </button>
  );
}

export function MobileMenu({
  setIsMenuOpen,
  ...props
}: NavProps & Pick<MobileMenuButtonProps, "setIsMenuOpen">) {
  const nav = useNavigation(props);
  const close = () => setIsMenuOpen(false);

  const renderLink = (link: NavLinkItem) => (
    <Link
      key={link.href}
      href={link.href}
      onClick={close}
      className={cn("block py-2.5 text-lg", link.active && "text-primary")}
    >
      {link.label}
    </Link>
  );

  const renderGroup = (group: NavGroup) => (
    <div key={group.label} className="border-t border-border py-4">
      <p className="display pb-1 text-lg">{group.label}</p>
      <div className="grid grid-cols-2 gap-x-6">
        {group.links.map(renderLink)}
      </div>
    </div>
  );

  return (
    <nav className="shell pb-8 min-[1100px]:hidden">
      <div className="grid grid-cols-2 gap-x-6 py-3">
        {[nav.compare, nav.outliers, nav.search].map(renderLink)}
        <a
          href={nav.language.href}
          hrefLang={nav.language.code}
          lang={nav.language.code}
          className="block py-2.5 text-lg"
        >
          {nav.language.label}
        </a>
      </div>
      {[...nav.budgets, nav.taxes, nav.firstNations, nav.about].map(
        renderGroup,
      )}
    </nav>
  );
}

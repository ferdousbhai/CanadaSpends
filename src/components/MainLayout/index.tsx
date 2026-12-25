"use client";
import { useState } from "react";
import { useLingui } from "@lingui/react/macro";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Footer } from "@/components/MainLayout/Footer";
import { RecruitmentBanner } from "@/components/RecruitmentBanner";
import DesktopNav from "./_components/DesktopNav";
import { MobileMenu, MobileMenuButton } from "./_components/MobileMenu";
import logoFull from "./logo-full.svg";
import type { NavProps } from "./nav";

export const MainLayout = ({
  children,
  provinces,
  municipalitiesByProvince,
}: { children: React.ReactNode } & Omit<NavProps, "pathname">) => {
  const { i18n } = useLingui();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navProps = {
    pathname: usePathname(),
    provinces,
    municipalitiesByProvince,
  };

  return (
    <>
      <RecruitmentBanner />
      <header className="relative z-100 border-b border-border bg-background">
        <div className="shell flex h-16 items-stretch justify-between gap-8">
          <Link href={`/${i18n.locale}`} className="flex shrink-0 items-center">
            <Image alt="Canada Spends" src={logoFull} className="h-10 w-auto" />
          </Link>
          <DesktopNav {...navProps} />
          <MobileMenuButton
            isMenuOpen={isMenuOpen}
            setIsMenuOpen={setIsMenuOpen}
          />
        </div>
        {isMenuOpen && (
          <MobileMenu {...navProps} setIsMenuOpen={setIsMenuOpen} />
        )}
      </header>
      <main className="overflow-clip bg-background text-foreground">
        {children}
      </main>
      <Footer />
    </>
  );
};

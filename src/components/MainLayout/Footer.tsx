"use client";

import { useLingui } from "@lingui/react/macro";
import Image from "next/image";
import Link from "next/link";
import { localizedPath } from "@/lib/utils";
import logoText from "./logo-text.svg";

const linkClass = "block py-1.5 text-[15px] text-linen-100/75 hover:text-white";

export const Footer = () => {
  const { t, i18n } = useLingui();
  const local = (path: string) => localizedPath(path, i18n.locale);

  const columns: Array<Array<{ label: string; href: string }>> = [
    [
      { label: t`Compare`, href: local("/compare") },
      { label: t`Outliers`, href: local("/leads") },
      { label: t`Contracts and grants`, href: local("/search") },
    ],
    [
      { label: "OpenAPI", href: "/api/v1/openapi.json" },
      { label: "MCP", href: "/api/mcp" },
      { label: "llms.txt", href: "/llms.txt" },
    ],
    [
      { label: t`About Us`, href: local("/about") },
      { label: t`Contact`, href: local("/contact") },
      { label: t`Whistleblowers`, href: local("/whistleblowers") },
    ],
    [
      {
        label: t`Newsletter`,
        href: "https://buildcanada.substack.com/subscribe",
      },
      { label: "X", href: "https://x.com/canada_spends" },
      {
        label: "Build Canada",
        href: "https://www.buildcanada.com/?utm_source=canadaspends&utm_medium=footer",
      },
    ],
  ];

  return (
    <footer className="bg-plate text-linen-100">
      <div className="shell flex flex-col gap-10 py-12 lg:flex-row lg:justify-between">
        <Image
          src={logoText}
          alt="Canada Spends"
          loading="eager"
          className="h-8 w-auto self-start"
        />
        <div className="grid grid-cols-2 gap-x-12 gap-y-6 sm:grid-cols-4">
          {columns.map((links) => (
            <div key={links[0].href}>
              {links.map(({ label, href }) =>
                href.startsWith("/") ? (
                  <Link key={href} href={href} className={linkClass}>
                    {label}
                  </Link>
                ) : (
                  <a
                    key={href}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    {label}
                  </a>
                ),
              )}
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
};

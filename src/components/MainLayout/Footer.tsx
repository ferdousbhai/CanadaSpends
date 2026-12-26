"use client";

import { useLingui } from "@lingui/react/macro";

const linkClass = "block py-1.5 text-[15px] text-linen-100/75 hover:text-white";

interface FooterLink {
  label: string;
  href: string;
  external?: boolean;
}

export const Footer = () => {
  const { t } = useLingui();

  const columns: FooterLink[][] = [
    [
      { label: "OpenAPI", href: "/api/v1/openapi.json" },
      { label: "MCP", href: "/api/mcp" },
      { label: "llms.txt", href: "/llms.txt" },
    ],
    [
      { label: "hi@buildcanada.com", href: "mailto:hi@buildcanada.com" },
      {
        label: t`Whistleblowers`,
        href: "https://whistleblowers.canadaspends.com",
        external: true,
      },
    ],
    [
      {
        label: t`Newsletter`,
        href: "https://buildcanada.substack.com/subscribe",
        external: true,
      },
      { label: "X", href: "https://x.com/canada_spends", external: true },
      {
        label: "Build Canada",
        href: "https://www.buildcanada.com/?utm_source=canadaspends&utm_medium=footer",
        external: true,
      },
    ],
  ];

  return (
    <footer className="bg-plate text-linen-100">
      <div className="shell py-10">
        <div className="grid grid-cols-2 gap-x-12 gap-y-6 sm:grid-cols-3">
          {columns.map((links) => (
            <div key={links[0].href}>
              {links.map(({ label, href, external }) => (
                <a
                  key={href}
                  href={href}
                  {...(external
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : {})}
                  className={linkClass}
                >
                  {label}
                </a>
              ))}
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
};

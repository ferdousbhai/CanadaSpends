import Link from "next/link";
import { cn, localizedPath } from "@/lib/utils";

export const Section = ({
  children,
  className = "",
  id,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
}) => {
  return (
    <div id={id} className={cn("mt-10", className)}>
      {children}
    </div>
  );
};

export const GraphMock = ({
  text,
  department,
}: {
  text?: React.ReactNode;
  department?: string;
  className?: string;
}) => (
  <div className="mt-8 max-w-5xl mx-auto bg-card rounded-xl shadow-chart slide-up slide-up-delay-2">
    <div
      className={`w-full h-80 bg-foreground/60 text-card flex items-center justify-center`}
    >
      {department} {text ?? "Graph"}
    </div>
  </div>
);

export const H1 = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <h1
    className={`text-[2.5rem] leading-[1.05] sm:text-6xl font-medium tracking-[-0.035em] ${className}`}
  >
    {children}
  </h1>
);

export const H2 = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <h2 className={`text-3xl font-medium tracking-[-0.025em] mb-6 ${className}`}>
    {children}
  </h2>
);

export const H3 = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <h3 className={`text-xl font-medium tracking-[-0.015em] mb-4 ${className}`}>
    {children}
  </h3>
);

export const ChartContainer = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => <div className={`mb-8 ${className}`}>{children}</div>;

export const P = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <p className={cn("max-w-[68ch] leading-relaxed mb-4", className)}>
    {children}
  </p>
);

export const UL = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <ul
    className={`max-w-[68ch] leading-relaxed mb-4 list-disc list-inside ${className}`}
  >
    {children}
  </ul>
);

export const Intro = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => <P className={cn("mt-5 text-xl leading-8", className)}>{children}</P>;

export const Page = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen bg-background text-foreground">{children}</div>
);

export const PageContent = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => <div className={cn("shell pt-2 pb-12", className)}>{children}</div>;

export const ExternalLink = ({
  children,
  href,
  className = "",
}: {
  children: React.ReactNode;
  href: string;
  className?: string;
}) => (
  <a
    href={href}
    className={`text-primary underline hover:text-auburn-900 ${className}`}
    target="_blank"
    rel="noopener noreferrer"
  >
    {children}
  </a>
);

export const InternalLink = ({
  children,
  href,
  className = "",
  lang,
}: {
  children: React.ReactNode;
  href: string;
  className?: string;
  lang?: string;
}) => {
  // If lang is provided, ensure the href is localized
  const localizedHref = lang ? localizedPath(href, lang) : href;

  return (
    <Link
      href={localizedHref}
      className={`text-primary underline hover:text-auburn-900 ${className}`}
    >
      {children}
    </Link>
  );
};

import contentBundle from "./generated/content-bundle.json";

const WORDS_PER_MINUTE = 200;

function estimateReadingTime(content: string): {
  text: string;
  minutes: number;
  time: number;
  words: number;
} {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  const minutes = words / WORDS_PER_MINUTE;
  const displayed = Math.max(1, Math.ceil(minutes));
  return {
    text: `${displayed} min read`,
    minutes,
    time: Math.round(minutes * 60 * 1000),
    words,
  };
}

// ============================================================================
// Type Definitions
// ============================================================================

export interface Author {
  id: string;
  name: string;
  bio: string;
  photo: string;
  social?: {
    twitter?: string;
    linkedin?: string;
    website?: string;
  };
}

export interface ArticleMetadata {
  title: string;
  subtitle: string;
  publishDate: string;
  author: string;
  thumbnail?: string;
  tags?: string[];
  relatedArticles?: string[];
  featured?: boolean;
}

export interface Article {
  slug: string;
  metadata: ArticleMetadata;
  content: string;
  readingTime: {
    text: string;
    minutes: number;
    time: number;
    words: number;
  };
  lang: string;
}

export interface ArticleWithAuthor extends Article {
  authorData: Author;
}

interface BundledArticleEntry {
  slug: string;
  lang: string;
  metadata: ArticleMetadata;
  content: string;
}

const bundledArticles = (
  contentBundle as unknown as {
    articles: {
      authors: Record<string, Author>;
      byLang: Record<string, Record<string, BundledArticleEntry>>;
    };
  }
).articles;

// ============================================================================
// Author Management
// ============================================================================

export function getAuthors(): Record<string, Author> {
  return bundledArticles.authors || {};
}

export function getAuthor(authorId: string): Author | null {
  const authors = getAuthors();
  return authors[authorId] || null;
}

// ============================================================================
// Core Article Functions
// ============================================================================

export function getArticleSlugs(lang: string): string[] {
  const byLang = bundledArticles.byLang[lang];
  if (!byLang) return [];
  return Object.keys(byLang);
}

export function getArticle(slug: string, lang: string): Article | null {
  const entry = bundledArticles.byLang[lang]?.[slug];
  if (!entry) return null;

  const stats = estimateReadingTime(entry.content);

  return {
    slug: entry.slug,
    metadata: entry.metadata,
    content: entry.content,
    readingTime: stats,
    lang: entry.lang,
  };
}

export function getArticleWithAuthor(
  slug: string,
  lang: string,
): ArticleWithAuthor | null {
  const article = getArticle(slug, lang);
  if (!article) return null;

  const authorData = getAuthor(article.metadata.author);
  if (!authorData) {
    console.warn(
      `Author "${article.metadata.author}" not found for article "${slug}"`,
    );
    return {
      ...article,
      authorData: {
        id: article.metadata.author,
        name: article.metadata.author,
        bio: "",
        photo: "",
      },
    };
  }

  return {
    ...article,
    authorData,
  };
}

export function getAllArticles(lang: string): ArticleWithAuthor[] {
  const slugs = getArticleSlugs(lang);

  return slugs
    .map((slug) => getArticleWithAuthor(slug, lang))
    .filter((article): article is ArticleWithAuthor => article !== null)
    .sort((a, b) => {
      const dateA = new Date(a.metadata.publishDate);
      const dateB = new Date(b.metadata.publishDate);
      return dateB.getTime() - dateA.getTime();
    });
}

export function getFeaturedArticles(lang: string): ArticleWithAuthor[] {
  return getAllArticles(lang).filter(
    (article) => article.metadata.featured === true,
  );
}

export function getRelatedArticles(
  slug: string,
  lang: string,
  limit: number = 3,
): ArticleWithAuthor[] {
  const article = getArticle(slug, lang);
  if (!article) return [];

  if (article.metadata.relatedArticles) {
    return article.metadata.relatedArticles
      .map((relatedSlug) => getArticleWithAuthor(relatedSlug, lang))
      .filter((a): a is ArticleWithAuthor => a !== null)
      .slice(0, limit);
  }

  const allArticles = getAllArticles(lang);
  const currentTags = article.metadata.tags || [];

  if (currentTags.length === 0) {
    return allArticles.filter((a) => a.slug !== slug).slice(0, limit);
  }

  const scored = allArticles
    .filter((a) => a.slug !== slug)
    .map((a) => {
      const tags = a.metadata.tags || [];
      const overlap = tags.filter((tag) => currentTags.includes(tag)).length;
      return { article: a, score: overlap };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((item) => item.article);
}

export function getArticlesByTag(
  tag: string,
  lang: string,
): ArticleWithAuthor[] {
  return getAllArticles(lang).filter((article) =>
    article.metadata.tags?.includes(tag),
  );
}

export function getAllTags(lang: string): string[] {
  const articles = getAllArticles(lang);
  const tagSet = new Set<string>();

  articles.forEach((article) => {
    article.metadata.tags?.forEach((tag) => tagSet.add(tag));
  });

  return Array.from(tagSet).sort();
}

// ============================================================================
// Helper Functions
// ============================================================================

export function formatDate(dateString: string, locale: string = "en"): string {
  const date = new Date(dateString);
  return date.toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function getArticleThumbnail(
  article: Article,
  fallback: string = "/logo.png",
): string {
  if (!article.metadata.thumbnail) return fallback;

  if (article.metadata.thumbnail.startsWith("./")) {
    return `/articles/${article.lang}/${article.slug}/${article.metadata.thumbnail.slice(2)}`;
  }

  return article.metadata.thumbnail;
}

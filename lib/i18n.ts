export const locales = ["en"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

export async function getMessages(locale: Locale = defaultLocale) {
  switch (locale) {
    case "en":
    default:
      return (await import("@/messages/en.json")).default;
  }
}

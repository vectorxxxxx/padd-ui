import { getRequestConfig } from "next-intl/server";

import { getMessages, defaultLocale, type Locale } from "../lib/i18n";

export default getRequestConfig(async ({ locale }) => {
  const resolvedLocale = (locale ?? defaultLocale) as Locale;

  return {
    locale: resolvedLocale,
    messages: await getMessages(resolvedLocale)
  };
});

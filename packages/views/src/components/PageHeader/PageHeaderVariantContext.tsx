import { createContext, useContext } from "react";

export type PageHeaderVariant = "bar" | "settings";

const PageHeaderVariantContext = createContext<PageHeaderVariant>("bar");

export const PageHeaderVariantProvider = PageHeaderVariantContext.Provider;

export const usePageHeaderVariant = () => useContext(PageHeaderVariantContext);

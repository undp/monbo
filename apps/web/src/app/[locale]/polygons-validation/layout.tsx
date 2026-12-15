import { FlowLayout } from "@/components/page/flow/FlowLayout";
import { LayoutProps } from "@/interfaces";

export default async function Layout({ children, params }: LayoutProps) {
  const { locale } = await params;
  return <FlowLayout locale={locale}>{children}</FlowLayout>;
}

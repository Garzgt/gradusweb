import ScrollRevealInit from "@/components/scroll-reveal-init";

export default function Layout({ children }) {
  return (
    <>
      <ScrollRevealInit />
      {children}
    </>
  );
}

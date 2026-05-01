import { Nav } from "@/components/Nav";
import { Hero } from "@/components/Hero";
import { Marquee } from "@/components/Marquee";
import { Solutions } from "@/components/Solutions";
import { Manifesto } from "@/components/Manifesto";
import { CaseStudies } from "@/components/CaseStudies";
import { Contact } from "@/components/Contact";
import { Footer } from "@/components/Footer";

const Index = () => {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <Nav />
      <Hero />
      <Marquee />
      <Solutions />
      <Manifesto />
      <CaseStudies />
      <Contact />
      <Footer />
    </main>
  );
};

export default Index;

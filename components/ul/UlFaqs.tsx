import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { UL_FAQS } from "@/data/unsecuredLoanContent";

const UlFaqs = ({ limit }: { limit?: number }) => (
  <section data-testid="ul-faqs">
    <h2 className="text-3xl md:text-4xl font-bold text-foreground">Frequently asked questions</h2>
    <Accordion type="single" collapsible className="mt-6 bg-card border border-border rounded-2xl px-5">
      {UL_FAQS.slice(0, limit).map((f, i) => (
        <AccordionItem key={f.q} value={`faq-${i}`} className="last:border-0">
          <AccordionTrigger className="text-left text-sm md:text-base font-semibold" data-testid={`ul-faq-${i}`}>{f.q}</AccordionTrigger>
          <AccordionContent className="text-sm text-muted-foreground leading-relaxed">{f.a}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  </section>
);

export default UlFaqs;

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { credupeApi } from "@/lib/credupe-api";
import { purposeIcon } from "./ul-utils";

const LoanPurposesSection = ({ title = "Choose your purpose" }: { title?: string }) => {
  const [purposes, setPurposes] = useState<any[]>([]);
  const navigate = useNavigate();
  useEffect(() => {
    const fetchPurposes = (credupeApi as any).ul?.purposes;
    if (typeof fetchPurposes === "function") {
      fetchPurposes().then((p: any[]) => setPurposes(p.filter((x) => x.showOnHomepage))).catch(() => setPurposes([]));
    }
  }, []);
  if (!purposes.length) return null;
  return (
    <section id="loan-purposes" data-testid="loan-purposes-section">
      <div className="mb-8">
        <h2 className="text-3xl md:text-4xl font-bold text-foreground">{title}</h2>
        <p className="text-muted-foreground mt-2 text-sm max-w-2xl">Purposes help us understand your need — every purpose follows the same simple application.</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {purposes.map((p, i) => {
          const Icon = purposeIcon(p.icon);
          return (
            <motion.button key={p.id} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.04 }}
              onClick={() => navigate(`/apply?purpose=${p.slug}`)} data-testid={`purpose-card-${p.slug}`}
              className="group text-left bg-card border border-border rounded-2xl p-5 hover:border-primary/40 hover:shadow-lg hover:-translate-y-0.5 transition-[transform,box-shadow,border-color] duration-200">
              <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                <Icon className="w-5 h-5" />
              </div>
              <p className="font-semibold text-foreground">{p.title}</p>
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2 min-h-[2rem]">{p.description}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">Apply Now <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" /></span>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
};

export default LoanPurposesSection;

"use client";

import { motion } from "framer-motion";
import { fadeUp } from "@/lib/motion-presets";
import { useMovimientoReducido } from "@/lib/use-movimiento-reducido";

/** Aparición on-scroll. Si el usuario prefiere menos movimiento, no anima. */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduce = useMovimientoReducido();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      variants={fadeUp}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-80px" }}
      transition={{ delay }}
    >
      {children}
    </motion.div>
  );
}

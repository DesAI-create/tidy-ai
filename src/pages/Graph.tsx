import React, { useMemo, useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Upload, Waypoints } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDocuments, type Document } from "@/hooks/useDocuments";
import { useAllDocumentLinks } from "@/hooks/useAllDocumentLinks";
import { DocumentDetails } from "@/components/DocumentDetails";
import { getFileConfig } from "@/lib/file-utils";
import { motion } from "framer-motion";

const WIDTH = 900;
const HEIGHT = 600;

interface Node {
  id: string;
  doc: Document;
  x: number;
  y: number;
  vx: number;
  vy: number;
  linked: boolean;
  wanderAngle: number;
  pulsePhase: number;
  pulseDuration: number;
}

interface Edge {
  source: string;
  target: string;
  label: string;
}

export default function Graph() {
  const navigate = useNavigate();
  const { data: documents = [], isLoading: docsLoading } = useDocuments();
  const { data: links = [], isLoading: linksLoading } = useAllDocumentLinks();

  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  
  // To trigger re-renders from the animation loop
  const [, forceRender] = useState(0);

  const nodesRef = useRef<Node[]>([]);
  const edgesRef = useRef<Edge[]>([]);
  const svgRef = useRef<SVGSVGElement>(null);
  
  const isLoading = docsLoading || linksLoading;

  // 1. Initialisation
  const { linkedCount, isoCount } = useMemo(() => {
    const docs = documents ?? [];
    const linkList = links ?? [];
    const linkedIds = new Set<string>();

    linkList.forEach((l) => {
      linkedIds.add(l.source_document_id);
      linkedIds.add(l.target_document_id);
    });

    const cx = WIDTH / 2;
    const cy = HEIGHT / 2;

    const nodes: Node[] = docs.map((d, i) => {
      const angle = (i / Math.max(docs.length, 1)) * Math.PI * 2;
      const r = 180 + (i % 3) * 60;
      
      const existing = nodesRef.current.find(n => n.id === d.id);

      return {
        id: d.id,
        doc: d,
        x: existing ? existing.x : cx + Math.cos(angle) * r,
        y: existing ? existing.y : cy + Math.sin(angle) * r,
        vx: existing ? existing.vx : 0,
        vy: existing ? existing.vy : 0,
        linked: linkedIds.has(d.id),
        wanderAngle: existing ? existing.wanderAngle : Math.random() * Math.PI * 2,
        pulsePhase: existing ? existing.pulsePhase : Math.random() * 3,
        pulseDuration: existing ? existing.pulseDuration : 2.4 + Math.random() * 1.8,
      };
    });

    const edges: Edge[] = linkList
      .filter((l) =>
        docs.find((d) => d.id === l.source_document_id) &&
        docs.find((d) => d.id === l.target_document_id)
      )
      .map((l) => ({
        source: l.source_document_id,
        target: l.target_document_id,
        label: l.relation_label || "",
      }));

    nodesRef.current = nodes;
    edgesRef.current = edges;


    return {
      linkedCount: linkedIds.size,
      isoCount: docs.length - linkedIds.size,
    };
  }, [documents, links]);

  // 2. Simulation physique
  const MIN_DIST = 95;

  useEffect(() => {
    let raf: number;

    const tick = () => {
      const ns = nodesRef.current;
      const es = edgesRef.current;

      const cx = WIDTH / 2;
      const cy = HEIGHT / 2;

      if (ns.length > 0) {
        // 1. Répulsion
        for (let i = 0; i < ns.length; i++) {
          for (let j = i + 1; j < ns.length; j++) {
            const a = ns[i];
            const b = ns[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 0.01;

            let f = 1400 / (dist * dist);
            if (dist < MIN_DIST) f += (MIN_DIST - dist) * 0.25;

            const fx = (dx / dist) * f;
            const fy = (dy / dist) * f;

            a.vx -= fx;
            a.vy -= fy;
            b.vx += fx;
            b.vy += fy;
          }
        }

        // 2. Ressorts (liens)
        const map = new Map(ns.map((n) => [n.id, n]));
        es.forEach((e) => {
          const a = map.get(e.source);
          const b = map.get(e.target);
          if (!a || !b) return;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 0.01;
          const target = 140;
          const k = 0.015;
          const f = (dist - target) * k;

          const fx = (dx / dist) * f;
          const fy = (dy / dist) * f;

          a.vx += fx;
          a.vy += fy;
          b.vx -= fx;
          b.vy -= fy;
        });

        // 3. Gravité + dérive organique ("wander") + amortissement
        ns.forEach((n) => {
          n.vx += (cx - n.x) * 0.0012;
          n.vy += (cy - n.y) * 0.0012;

          n.wanderAngle += (Math.random() - 0.5) * 0.5;
          n.vx += Math.cos(n.wanderAngle) * 0.14;
          n.vy += Math.sin(n.wanderAngle) * 0.14;

          n.vx *= 0.96;
          n.vy *= 0.96;

          if (n.id !== dragId) {
            n.x += n.vx;
            n.y += n.vy;
          }

          n.x = Math.max(40, Math.min(WIDTH - 40, n.x));
          n.y = Math.max(40, Math.min(HEIGHT - 40, n.y));
        });

        forceRender((v) => (v + 1) % 1000000);
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [dragId]);

  // 3. Drag & drop handlers
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragId || !svgRef.current) return;

    const rect = svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * WIDTH;
    const y = ((e.clientY - rect.top) / rect.height) * HEIGHT;

    const n = nodesRef.current.find((nn) => nn.id === dragId);
    if (n) {
      n.x = x;
      n.y = y;
      n.vx = 0;
      n.vy = 0;
    }
  };

  const nodeMap = new Map(nodesRef.current.map((n) => [n.id, n]));
  const hasNodes = nodesRef.current.length > 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col p-4 lg:p-0">
      <section className="relative min-h-[75vh] flex-1 overflow-hidden rounded-[30px] bg-[#F4F7F6] dark:bg-[#12160C] lg:min-h-0">
        {/* Halos d'ambiance */}
        <div className="pointer-events-none absolute left-[18%] top-[20%] h-[460px] w-[460px] rounded-full bg-sky/70 blur-[70px] dark:bg-sky/15" />
        <div className="pointer-events-none absolute left-[52%] top-[40%] h-[420px] w-[420px] rounded-full bg-olive-light/45 blur-[80px] dark:bg-olive-light/20" />

        {/* En-tête en verre */}
        <div className="surface-glass absolute inset-x-4 top-4 z-20 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[22px] py-3.5 pl-[22px] pr-4">
          <h1 className="flex-1 text-[28px] leading-none">
            Graphe de <em>connaissances</em>
          </h1>
          <span className="flex items-center gap-[7px] text-[13px]">
            <span className="h-[9px] w-[9px] rounded-full bg-olive-light shadow-[0_0_0_3px_hsl(var(--olive-light)/0.3)]" />
            {linkedCount} lié{linkedCount > 1 ? "s" : ""}
          </span>
          <span className="flex items-center gap-[7px] text-[13px] text-sage">
            <span className="h-[9px] w-[9px] rounded-full bg-[hsl(var(--iso))]" />
            {isoCount} isolé{isoCount > 1 ? "s" : ""}
          </span>
        </div>

        {isLoading ? (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3.5">
            <div className="relative h-[120px] w-[120px]">
              {[
                { x: 50, y: 46, s: 24 },
                { x: 10, y: 10, s: 16 },
                { x: 92, y: 14, s: 14 },
                { x: 8, y: 90, s: 14 },
                { x: 90, y: 92, s: 18 },
              ].map((k, i) => (
                <span
                  key={i}
                  className="absolute rounded-full bg-olive/30"
                  style={{ left: k.x, top: k.y, width: k.s, height: k.s, animation: `tidyPulse 1.6s ease-in-out ${i * 0.15}s infinite` }}
                />
              ))}
            </div>
            <p className="text-sm text-sage">Construction du graphe…</p>
          </div>
        ) : !hasNodes ? (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3.5 px-6 text-center">
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center gap-3.5">
              <div className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-card/70 text-olive">
                <Waypoints size={28} />
              </div>
              <h2 className="text-[32px]">Aucun document</h2>
              <p className="max-w-[440px] text-[15px] leading-[1.55] text-sage">
                Uploadez des documents et liez-les entre eux pour voir votre graphe de connaissances apparaître ici.
              </p>
              <Button size="lg" className="h-[46px] px-[22px] text-sm" onClick={() => navigate("/")}>
                <Upload size={16} /> Uploader des documents
              </Button>
            </motion.div>
          </div>
        ) : (
          <div className="absolute inset-0 z-10 flex items-center justify-center px-4 pb-16 pt-24">
            <motion.svg
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              ref={svgRef}
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              className="aspect-[3/2] max-h-full w-full max-w-[1200px] cursor-grab touch-none active:cursor-grabbing"
              onPointerMove={onPointerMove}
              onPointerUp={() => setDragId(null)}
              onPointerLeave={() => setDragId(null)}
            >
              <defs>
                <filter id="softGlow" x="-100%" y="-100%" width="300%" height="300%">
                  <feGaussianBlur stdDeviation="10" />
                </filter>
              </defs>

              {/* Arêtes */}
              {edgesRef.current.map((e, i) => {
                const a = nodeMap.get(e.source);
                const b = nodeMap.get(e.target);
                if (!a || !b) return null;

                const highlight = !!hoverId && (hoverId === e.source || hoverId === e.target);
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const dist = Math.sqrt(dx * dx + dy * dy) || 1;
                const curve = (i % 2 === 0 ? 1 : -1) * Math.min(30, dist * 0.15);
                const midX = (a.x + b.x) / 2 + (-dy / dist) * curve;
                const midY = (a.y + b.y) / 2 + (dx / dist) * curve;
                const pathD = `M ${a.x} ${a.y} Q ${midX} ${midY} ${b.x} ${b.y}`;
                const labelX = 0.25 * a.x + 0.5 * midX + 0.25 * b.x;
                const labelY = 0.25 * a.y + 0.5 * midY + 0.25 * b.y;

                return (
                  <g key={i} className="transition-opacity duration-300" opacity={hoverId && !highlight ? 0.3 : 1}>
                    <path
                      d={pathD}
                      fill="none"
                      stroke={highlight ? "hsl(var(--olive))" : "hsl(var(--olive) / 0.25)"}
                      strokeWidth={highlight ? 2 : 1.2}
                      strokeLinecap="round"
                      strokeDasharray={highlight ? "6 6" : undefined}
                      style={highlight ? { animation: "tidyDash 1s linear infinite" } : undefined}
                    />
                    {highlight && e.label && (
                      <g className="pointer-events-none">
                        <rect
                          x={labelX - (e.label.length * 3.6 + 11)}
                          y={labelY - 13}
                          width={e.label.length * 7.2 + 22}
                          height={26}
                          rx={13}
                          className="fill-foreground dark:fill-[hsl(var(--olive-light))]"
                        />
                        <text
                          x={labelX}
                          y={labelY + 4}
                          textAnchor="middle"
                          fontSize="12"
                          fontWeight="500"
                          className="fill-background dark:fill-[#121212]"
                        >
                          {e.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Nœuds */}
              {nodesRef.current.map((n) => {
                const Icon = getFileConfig(n.doc.file_type).icon;
                const isHover = hoverId === n.id;
                const isFaded =
                  !!hoverId &&
                  hoverId !== n.id &&
                  !edgesRef.current.some(
                    (e) => (e.source === n.id && e.target === hoverId) || (e.target === n.id && e.source === hoverId)
                  );
                const r = isHover ? 38 : n.linked ? 30 : 21;
                const iconSize = n.linked || isHover ? 24 : 16;

                return (
                  <g
                    key={n.id}
                    // La position vit UNIQUEMENT dans l'attribut `transform` (mêmes unités viewBox que les
                    // arêtes). Ne surtout pas y ajouter de transition CSS : la boucle physique le réécrit
                    // à chaque frame, la transition ferait traîner le nœud derrière ses arêtes.
                    transform={`translate(${n.x}, ${n.y})`}
                    className="cursor-pointer transition-opacity duration-300"
                    style={{ opacity: isFaded ? 0.3 : 1 }}
                    onPointerDown={(ev) => {
                      (ev.target as Element).setPointerCapture?.(ev.pointerId);
                      setDragId(n.id);
                    }}
                    onPointerUp={() => setDragId(null)}
                    onClick={() => setSelectedDoc(n.doc)}
                    onMouseEnter={() => setHoverId(n.id)}
                    onMouseLeave={() => setHoverId(null)}
                  >
                    {(n.linked || isHover) && (
                      <circle
                        r={r + (isHover ? 16 : 10)}
                        fill="hsl(var(--olive-light))"
                        opacity={isHover ? 0.55 : 0.4}
                        filter="url(#softGlow)"
                      />
                    )}
                    <circle
                      r={r}
                      className={
                        isHover
                          ? "fill-foreground dark:fill-[hsl(var(--olive-light))]"
                          : n.linked
                            ? "fill-[hsl(var(--olive-light))]"
                            : "fill-[hsl(var(--iso))]"
                      }
                    />
                    <foreignObject x={-iconSize / 2} y={-iconSize / 2} width={iconSize} height={iconSize} className="pointer-events-none">
                      <div
                        className={
                          isHover
                            ? "flex h-full w-full items-center justify-center text-olive-light dark:text-[#121212]"
                            : n.linked
                              ? "flex h-full w-full items-center justify-center text-[#262E0A]"
                              : "flex h-full w-full items-center justify-center text-[hsl(var(--iso-fg))]"
                        }
                      >
                        <Icon size={iconSize} strokeWidth={2} />
                      </div>
                    </foreignObject>
                    <text
                      textAnchor="middle"
                      y={r + 20}
                      fontSize="12"
                      fontWeight={isHover ? 600 : 500}
                      className="pointer-events-none select-none fill-foreground"
                      stroke="hsl(var(--background))"
                      strokeWidth={4}
                      strokeLinejoin="round"
                      paintOrder="stroke"
                    >
                      {n.doc.original_filename.length > 26 ? n.doc.original_filename.slice(0, 24) + "…" : n.doc.original_filename}
                    </text>
                  </g>
                );
              })}
            </motion.svg>
          </div>
        )}

        {/* Légende */}
        {!isLoading && hasNodes && (
          <div className="surface-glass absolute bottom-4 left-4 z-20 flex flex-col gap-[9px] rounded-[20px] px-4 py-3.5 text-[12.5px]">
            <div className="eyebrow">Légende</div>
            <div className="flex items-center gap-[9px]">
              <span className="h-4 w-4 rounded-full bg-olive-light shadow-[0_0_10px_hsl(var(--olive-light)/0.8)]" />
              Document lié
            </div>
            <div className="flex items-center gap-[9px]">
              <span className="mx-[2.5px] h-[11px] w-[11px] rounded-full bg-[hsl(var(--iso))]" />
              Document isolé
            </div>
            <div className="flex items-center gap-[9px]">
              <span className="w-4 border-t-[1.5px] border-dashed border-olive" />
              Relation
            </div>
          </div>
        )}
      </section>

      <DocumentDetails doc={selectedDoc} onClose={() => setSelectedDoc(null)} />
    </div>
  );
}

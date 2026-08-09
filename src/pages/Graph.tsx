import React, { useMemo, useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Network } from "lucide-react";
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

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  opacity: number;
  twinklePhase: number;
  twinkleSpeed: number;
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
  
  // Particles
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);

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

    // Init particles
    if (particlesRef.current.length === 0) {
      const newParticles: Particle[] = [];
      for (let i = 0; i < 60; i++) {
        newParticles.push({
          x: Math.random() * WIDTH,
          y: Math.random() * HEIGHT,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          size: Math.random() * 2 + 0.5,
          opacity: Math.random() * 0.5 + 0.2,
          twinklePhase: Math.random() * Math.PI * 2,
          twinkleSpeed: 0.02 + Math.random() * 0.03,
        });
      }
      particlesRef.current = newParticles;
    }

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
      const ps = particlesRef.current;
      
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

      // 4. Update canvas particles
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, WIDTH, HEIGHT);
          
          // Draw connections between particles (constellation effect)
          ctx.lineWidth = 0.5;
          for (let i = 0; i < ps.length; i++) {
            for (let j = i + 1; j < ps.length; j++) {
              const dx = ps[i].x - ps[j].x;
              const dy = ps[i].y - ps[j].y;
              const dist = Math.sqrt(dx * dx + dy * dy);
              if (dist < 70) {
                ctx.beginPath();
                ctx.moveTo(ps[i].x, ps[i].y);
                ctx.lineTo(ps[j].x, ps[j].y);
                const opacity = (1 - dist / 70) * 0.2;
                ctx.strokeStyle = `rgba(150, 150, 200, ${opacity})`;
                ctx.stroke();
              }
            }
          }

          // Draw particles (with a gentle twinkle so the field feels alive)
          ps.forEach((p) => {
            p.x += p.vx;
            p.y += p.vy;
            p.twinklePhase += p.twinkleSpeed;

            if (p.x < 0 || p.x > WIDTH) p.vx *= -1;
            if (p.y < 0 || p.y > HEIGHT) p.vy *= -1;

            p.x = Math.max(0, Math.min(WIDTH, p.x));
            p.y = Math.max(0, Math.min(HEIGHT, p.y));

            const twinkle = 0.55 + 0.45 * Math.sin(p.twinklePhase);
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(180, 200, 255, ${p.opacity * twinkle})`;
            ctx.fill();
          });
        }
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

  return (
    <div className="min-h-screen bg-background pb-20 flex flex-col">
      <header className="border-b border-border/50 bg-background/80 backdrop-blur-xl sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft size={20} />
          </Button>
          <Network className="text-primary" size={22} />
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold font-display text-foreground">
              Graphe de connaissances
            </h1>
            <p className="text-xs text-muted-foreground">
              {linkedCount} liés · {isoCount} isolés
            </p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 relative flex items-center justify-center overflow-hidden bg-background/50">
        {/* Animated Background Glows */}
        <div className="absolute inset-0 z-0 opacity-30 pointer-events-none overflow-hidden">
          <div className="absolute top-[20%] left-[20%] w-[40rem] h-[40rem] bg-primary/20 rounded-full blur-[100px] mix-blend-screen animate-pulse" style={{ animationDuration: '7s' }} />
          <div className="absolute bottom-[20%] right-[20%] w-[35rem] h-[35rem] bg-blue-500/10 rounded-full blur-[100px] mix-blend-screen animate-pulse" style={{ animationDuration: '5s', animationDelay: '1s' }} />
        </div>
        
        {/* Particle Canvas */}
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          className="absolute z-0 w-full max-w-[1200px] aspect-[3/2] max-h-[80vh] pointer-events-none opacity-60"
        />

        {isLoading ? (
          <div className="flex items-center justify-center w-full h-full z-10">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-3">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center">
                <Network className="text-primary animate-pulse" size={28} />
              </div>
              <p className="text-muted-foreground">Chargement du graphe…</p>
            </motion.div>
          </div>
        ) : nodesRef.current.length === 0 ? (
          <div className="flex items-center justify-center w-full h-full z-10">
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-center space-y-3 max-w-sm">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-primary/20 animate-ping opacity-20" />
                <Network className="text-primary relative z-10" size={28} />
              </div>
              <h2 className="text-xl font-bold font-display text-foreground">Aucun document</h2>
              <p className="text-sm text-muted-foreground">Uploadez des documents et liez-les entre eux pour voir votre graphe de connaissances apparaître ici.</p>
              <Button onClick={() => navigate("/")} className="gradient-bg text-primary-foreground border-0 hover:scale-105 transition-transform">Uploader des documents</Button>
            </motion.div>
          </div>
        ) : (
          <motion.svg
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            ref={svgRef}
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="w-full max-w-[1200px] aspect-[3/2] max-h-[80vh] cursor-grab active:cursor-grabbing touch-none z-10 drop-shadow-2xl"
            onPointerMove={onPointerMove}
            onPointerUp={() => setDragId(null)}
            onPointerLeave={() => setDragId(null)}
          >
            <defs>
              <radialGradient id="linkedGrad" cx="30%" cy="30%" r="70%">
                <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="1" />
                <stop offset="60%" stopColor="hsl(var(--primary))" stopOpacity="0.8" />
                <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.4" />
              </radialGradient>
              <radialGradient id="isoGrad" cx="30%" cy="30%" r="70%">
                <stop offset="0%" stopColor="hsl(var(--muted-foreground))" stopOpacity="0.7" />
                <stop offset="100%" stopColor="hsl(var(--muted-foreground))" stopOpacity="0.3" />
              </radialGradient>
              <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="6" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
              <filter id="strongGlow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="12" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>
            <style>
              {`
                @keyframes flowAnim {
                  from { stroke-dashoffset: 24; }
                  to { stroke-dashoffset: 0; }
                }
                .edge-flow {
                  stroke-dasharray: 6 6;
                  animation: flowAnim 1s linear infinite;
                }
                .edge-flow-subtle {
                  stroke-dasharray: 3 9;
                  animation: flowAnim 3.5s linear infinite;
                }
                .node-pulse {
                  animation: pulseNode 3s infinite alternate ease-in-out;
                }
                @keyframes pulseNode {
                  0% { filter: brightness(1); }
                  100% { filter: brightness(1.25); }
                }
              `}
            </style>

            {/* Arêtes */}
            {edgesRef.current.map((e, i) => {
              const a = nodeMap.get(e.source);
              const b = nodeMap.get(e.target);
              if (!a || !b) return null;

              const highlight = hoverId && (hoverId === e.source || hoverId === e.target);
              const linkedBoth = a.linked && b.linked;

              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const dist = Math.sqrt(dx * dx + dy * dy) || 1;
              const curve = (i % 2 === 0 ? 1 : -1) * Math.min(30, dist * 0.15);
              const nx = -dy / dist;
              const ny = dx / dist;
              const midX = (a.x + b.x) / 2 + nx * curve;
              const midY = (a.y + b.y) / 2 + ny * curve;
              const pathD = `M ${a.x} ${a.y} Q ${midX} ${midY} ${b.x} ${b.y}`;

              return (
                <g key={i} className="transition-opacity duration-300" opacity={hoverId && !highlight ? 0.2 : 1}>
                  {highlight && (
                    <path
                      d={pathD}
                      fill="none"
                      stroke="hsl(var(--primary))"
                      strokeOpacity={0.3}
                      strokeWidth={6}
                      filter="url(#glow)"
                      className="pointer-events-none"
                    />
                  )}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={highlight ? "hsl(var(--primary))" : linkedBoth ? "hsl(var(--primary))" : "hsl(var(--border))"}
                    strokeOpacity={highlight ? 1 : linkedBoth ? 0.4 : 0.25}
                    strokeWidth={highlight ? 2.5 : 1.5}
                    className={highlight ? "edge-flow" : linkedBoth ? "edge-flow-subtle" : ""}
                  />
                  {linkedBoth && (
                    <circle r={highlight ? 3 : 2} fill="hsl(var(--primary))" opacity={highlight ? 0.9 : 0.5}>
                      <animateMotion dur={`${3 + (i % 3)}s`} repeatCount="indefinite" path={pathD} />
                    </circle>
                  )}
                  {highlight && e.label && (
                    <g className="pointer-events-none">
                      <rect
                        x={(a.x + b.x) / 2 - (e.label.length * 3.5) - 6}
                        y={(a.y + b.y) / 2 - 14}
                        width={(e.label.length * 7) + 12}
                        height={20}
                        rx={10}
                        fill="hsl(var(--background))"
                        fillOpacity={0.9}
                        stroke="hsl(var(--primary))"
                        strokeWidth={1}
                      />
                      <text
                        x={(a.x + b.x) / 2}
                        y={(a.y + b.y) / 2 + 3}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="600"
                        fill="hsl(var(--primary))"
                        className="drop-shadow-sm"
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
              const cfg = getFileConfig(n.doc.file_type);
              const Icon = cfg.icon;
              const isHover = hoverId === n.id;
              const isFaded = hoverId && hoverId !== n.id && !edgesRef.current.some(e => (e.source === n.id && e.target === hoverId) || (e.target === n.id && e.source === hoverId));
              const r = n.linked ? 28 : 22;
              const iconSize = n.linked ? 26 : 20;

              return (
                <g
                  key={n.id}
                  // Position lives ONLY in this SVG `transform` attribute
                  // (same viewBox units the edges use for a.x/a.y/b.x/b.y) -
                  // no more duplicate CSS `style.transform`. Hover-scale is
                  // folded in here too: it composes after the translate, so
                  // it scales around the node's own center, no
                  // transform-origin needed.
                  //
                  // Critically, `transform` must NOT be in the CSS
                  // transition list below: the physics loop changes this
                  // attribute every animation frame (~16ms), and a CSS
                  // transition on it makes the browser continuously ease
                  // toward each new target instead of snapping to it - the
                  // node's PAINTED position then perpetually lags behind
                  // its true x/y while it's moving, even though the
                  // attribute itself (and the edges, which read a.x/a.y
                  // directly with no transition at all) are always exactly
                  // correct. That lag is what looked like the edge
                  // "detaching" from the node during movement. Only
                  // `opacity` transitions here (safe - it's not driven by
                  // the per-frame physics loop).
                  transform={`translate(${n.x}, ${n.y})${isHover ? " scale(1.15)" : ""}`}
                  className={`cursor-pointer transition-opacity duration-300 ${!dragId ? 'node-pulse' : ''}`}
                  style={{
                    opacity: isFaded ? 0.2 : 1,
                    animationDelay: `${n.pulsePhase}s`,
                    animationDuration: `${n.pulseDuration}s`,
                  }}
                  onPointerDown={(ev) => {
                    (ev.target as Element).setPointerCapture?.(ev.pointerId);
                    setDragId(n.id);
                  }}
                  onPointerUp={() => setDragId(null)}
                  onClick={() => setSelectedDoc(n.doc)}
                  onMouseEnter={() => setHoverId(n.id)}
                  onMouseLeave={() => setHoverId(null)}
                >
                  {/* Halo animé au survol */}
                  {(isHover || (n.linked && !hoverId)) && (
                    <circle
                      r={r + (isHover ? 14 : 8)}
                      fill={n.linked ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))"}
                      opacity={isHover ? 0.35 : 0.15}
                      className="transition-all duration-500"
                      filter="url(#strongGlow)"
                    />
                  )}

                  {/* Cercle principal avec gradient amélioré */}
                  <circle
                    r={r}
                    fill={n.linked ? "url(#linkedGrad)" : "url(#isoGrad)"}
                    stroke={isHover ? "hsl(var(--primary))" : "hsl(var(--background))"}
                    strokeWidth={isHover ? 3 : 2}
                    filter={n.linked ? "url(#glow)" : undefined}
                    className="transition-all duration-300 shadow-xl"
                  />

                  {/* Icône */}
                  <foreignObject
                    x={-iconSize / 2}
                    y={-iconSize / 2}
                    width={iconSize}
                    height={iconSize}
                    className="pointer-events-none"
                  >
                    <div className="flex items-center justify-center w-full h-full text-white/90 drop-shadow-md">
                      <Icon size={iconSize} strokeWidth={2.5} />
                    </div>
                  </foreignObject>

                  {/* Bulle pour le nom du fichier (visible uniquement au survol ou si lié) */}
                  {(isHover || !hoverId) && (
                    <g className="pointer-events-none transition-opacity duration-300" opacity={isHover ? 1 : 0.85}>
                      <text
                        textAnchor="middle"
                        y={r + 22}
                        fontSize="12"
                        fontWeight={isHover ? "700" : "500"}
                        fill="hsl(var(--foreground))"
                        className="select-none drop-shadow-lg"
                        style={{ textShadow: "0px 2px 4px rgba(0,0,0,0.6)" }}
                      >
                        {n.doc.original_filename.length > 24
                          ? n.doc.original_filename.slice(0, 22) + "…"
                          : n.doc.original_filename}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </motion.svg>
        )}
      </div>

      <DocumentDetails doc={selectedDoc} onClose={() => setSelectedDoc(null)} />
    </div>
  );
}



import type { Reseau } from '../engine/reseau';
import type { VueSimulation } from '../engine/Simulation';
import type { Feu, Selection } from '../engine/types';

// Tableau de contrôle optique. Coordonnées : x en mètres -> abscisse écran,
// rang -> ordonnée. Gris : zone libre. Blanc : enclenchée. Rouge : occupée.

export const LARGEUR = 1200;
export const HAUTEUR = 372;
// Échelle par morceaux : la pleine voie est comprimée, les têtes de gare
// dilatées — c'est là que l'agent travaille.
const BX = [0, 800, 1450, 3250, 4400, 6000];
const BS = [44, 140, 236, 1000, 1092, 1168];
const sx = (x: number) => {
  for (let i = 0; i < BX.length - 1; i++) {
    if (x <= BX[i + 1]) return BS[i] + ((x - BX[i]) / (BX[i + 1] - BX[i])) * (BS[i + 1] - BS[i]);
  }
  return BS[BS.length - 1];
};
const sy = (rang: number) => 78 + rang * 78;

const COULEUR_FEU: Partial<Record<Feu, string>> = {
  rouge: '#ff3b3b', rouge_clignotant: '#ff3b3b', jaune: '#ffc93a', jaune_clignotant: '#ffc93a',
  vert: '#3ddc84', vert_clignotant: '#3ddc84', blanc: '#f4f7ff', blanc_clignotant: '#f4f7ff',
  violet: '#b06bff', double_jaune_horizontal: '#ffc93a', double_jaune_vertical: '#ffc93a',
  double_jaune_horizontal_clignotant: '#ffc93a', double_jaune_vertical_clignotant: '#ffc93a',
};

interface Props {
  reseau: Reseau;
  vue: VueSimulation;
  origine: string | null;
  destinations: Set<string>;
  surbrillance: string[];
  onSignal: (id: string) => void;
  onAiguille: (id: string) => void;
  onZone: (id: string) => void;
  onTrain: (numero: string) => void;
}

export function TCO({ reseau, vue, origine, destinations, surbrillance, onSignal, onAiguille, onZone, onTrain }: Props) {
  const gare = reseau.gare;
  const pt = (noeud: string) => {
    const n = reseau.noeud.get(noeud)!;
    return { x: sx(n.x), y: sy(n.rang) };
  };
  const sel: Selection = vue.selection;
  const surZone = (zone: string, pos: number) => {
    const z = reseau.zone.get(zone)!;
    const a = pt(z.a);
    const b = pt(z.b);
    const f = Math.max(0, Math.min(1, pos / reseau.longueur(zone)));
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  };

  return (
    <svg viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`} className="tco" role="img" aria-label={`TCO de ${gare.nom}`}>
      <rect width={LARGEUR} height={HAUTEUR} fill="#0a1719" />

      {/* Quais */}
      {gare.quais.map((q) => {
        const z = reseau.zone.get(q.zone)!;
        const y = sy(reseau.noeud.get(z.a)!.rang);
        return (
          <g key={q.id}>
            <rect x={sx(q.xDebut)} y={y - 24} width={sx(q.xFin) - sx(q.xDebut)} height={12} rx={2} fill="#22424a" />
            <text x={(sx(q.xDebut) + sx(q.xFin)) / 2} y={y - 14.5} fontSize={10.5} textAnchor="middle" fill="#9fb5b3">{q.nom}</text>
          </g>
        );
      })}

      {/* Noms de voies et limites */}
      {[['V1', 0], ['V2', 1], ['V4', 2]].map(([v, r]) => (
        <text key={v} x={8} y={sy(r as number) + 4} fontSize={15} fontWeight={800} fill="#9fb5b3">{v}</text>
      ))}
      <text x={sx(2300)} y={sy(3) + 26} fontSize={12} fill="#7f9b9a" textAnchor="middle">V6 — évitement</text>
      <text x={sx(5200)} y={sy(3) + 24} fontSize={12} fill="#7f9b9a" textAnchor="middle">voie unique — cant. téléphonique</text>
      <text x={sx(6000)} y={sy(3) - 8} fontSize={13} fill="#9fb5b3" textAnchor="end">Gare B →</text>
      <text x={sx(0)} y={24} fontSize={13} fill="#9fb5b3">← Casablanca · B.A.L.</text>
      <text x={sx(6000)} y={24} fontSize={13} fill="#9fb5b3" textAnchor="end">B.A.L. · Kénitra →</text>

      {/* Zones */}
      {gare.zones.map((z) => {
        const a = pt(z.a);
        const b = pt(z.b);
        const occ = vue.occupation[z.id];
        const trace = vue.trace[z.id];
        const choisie = sel.nature === 'zone' && sel.id === z.id;
        return (
          <g key={z.id} onClick={() => onZone(z.id)} style={{ cursor: 'pointer' }}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={16} />
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y}
              stroke={occ ? 'var(--occ)' : trace ? 'var(--trace)' : 'var(--rail)'}
              strokeWidth={occ || trace ? 6 : 4} strokeLinecap="butt" />
            {choisie && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--accent)" strokeWidth={12} opacity={0.35} />}
          </g>
        );
      })}

      {/* Joints isolants */}
      {gare.noeuds.filter((n) => !reseau.aiguilleAuNoeud.has(n.id)).map((n) => (
        <line key={n.id} x1={sx(n.x)} y1={sy(n.rang) - 6} x2={sx(n.x)} y2={sy(n.rang) + 6} stroke="#0a1719" strokeWidth={2.5} />
      ))}

      {/* Aiguilles : la branche non donnée est coupée près de la pointe */}
      {gare.aiguilles.map((a) => {
        const e = vue.aiguilles[a.id];
        const p = pt(a.noeud);
        const inactive = e.position === 'directe' ? a.deviee : a.directe;
        const zi = reseau.zone.get(inactive)!;
        const autre = pt(zi.a === a.noeud ? zi.b : zi.a);
        const dx = autre.x - p.x;
        const dy = autre.y - p.y;
        const l = Math.hypot(dx, dy);
        const ux = dx / l;
        const uy = dy / l;
        const enHaut = reseau.noeud.get(a.noeud)!.rang === 0 || (dy > 0);
        const choisie = sel.nature === 'aiguille' && sel.id === a.id;
        return (
          <g key={a.id} onClick={() => onAiguille(a.id)} style={{ cursor: 'pointer' }}>
            {!e.mouvement && (
              <line x1={p.x + ux * 3} y1={p.y + uy * 3} x2={p.x + ux * 13} y2={p.y + uy * 13} stroke="#0a1719" strokeWidth={9} />
            )}
            <circle cx={p.x} cy={p.y} r={14} fill="transparent" />
            {(e.derangement || e.mouvement) && (
              <circle cx={p.x} cy={p.y} r={8} fill="none" stroke={e.derangement ? 'var(--warn)' : '#fff'} strokeWidth={2.5} className="cligne" />
            )}
            {choisie && <circle cx={p.x} cy={p.y} r={12} fill="none" stroke="var(--accent)" strokeWidth={2.5} />}
            <text x={p.x} y={enHaut ? p.y - 12 : p.y + 22} fontSize={12} textAnchor="middle"
              fill={e.enclenchee ? '#f2f6f3' : '#7f9b9a'} fontWeight={e.enclenchee ? 800 : 400}>
              {a.id}{e.boulon ? ' ⊕' : ''}
            </text>
          </g>
        );
      })}

      {/* Trains */}
      {vue.trains.map((t) => (
        <g key={t.uid} onClick={() => onTrain(t.numero)} style={{ cursor: 'pointer' }}>
          {t.corps.map((c, i) => {
            const a = surZone(c.zone, c.de);
            const b = surZone(c.zone, c.a);
            return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--train)" strokeWidth={10} strokeLinecap="round" />;
          })}
          {t.tete && (() => {
            const h = surZone(t.tete.zone, t.tete.pos);
            const haut = t.sens === 'G2D';
            return (
              <g>
                <polygon
                  points={haut ? `${h.x + 9},${h.y} ${h.x + 1},${h.y - 6} ${h.x + 1},${h.y + 6}` : `${h.x - 9},${h.y} ${h.x - 1},${h.y - 6} ${h.x - 1},${h.y + 6}`}
                  fill="#dff6ff" />
                <rect x={h.x - 28} y={haut ? h.y + 9 : h.y - 27} width={56} height={18} rx={4}
                  fill={t.etat === 'deraille' ? 'var(--occ)' : '#0a3b52'} stroke="var(--train)" />
                <text x={h.x} y={haut ? h.y + 22.5 : h.y - 13.5} fontSize={13} fontWeight={800} textAnchor="middle" fill="#dff6ff">
                  {t.numero}
                </text>
              </g>
            );
          })()}
        </g>
      ))}

      {/* Signaux */}
      {gare.signaux.map((s) => {
        const p = pt(s.noeud);
        const ind = vue.indications[s.id];
        const g2d = s.sens === 'G2D';
        const y = g2d ? p.y - 33 : p.y + 33;
        const feux = (ind?.feux ?? []).filter((f) => f !== 'eteint').slice(0, 3);
        const largeur = Math.max(1, feux.length) * 13 + 7;
        const x0 = g2d ? p.x - largeur - 2 : p.x + 2;
        const estOrigine = origine === s.id;
        const estDest = destinations.has(s.id);
        const choisi = sel.nature === 'signal' && sel.id === s.id;
        const brille = surbrillance.includes(s.id);
        const carre = s.fonction === 'carre';
        return (
          <g key={s.id} onClick={() => onSignal(s.id)} style={{ cursor: 'pointer' }}>
            <rect x={x0 - 12} y={y - 18} width={largeur + 24} height={40} fill="transparent" />
            <line x1={p.x} y1={p.y} x2={p.x} y2={y} stroke="#9fb5b3" strokeWidth={1.5} />
            <line x1={p.x} y1={y} x2={g2d ? p.x - 4 : p.x + 4} y2={y} stroke="#9fb5b3" strokeWidth={1.5} />
            {(estDest || brille) && <rect x={x0 - 6} y={y - 13} width={largeur + 12} height={26} rx={6} fill="none" stroke="var(--accent)" strokeWidth={2.5} className={estDest ? 'cligne' : undefined} />}
            {(estOrigine || choisi) && <rect x={x0 - 6} y={y - 13} width={largeur + 12} height={26} rx={6} fill="var(--accent)" opacity={0.35} />}
            <rect x={x0} y={y - 9} width={largeur} height={18} rx={carre ? 3 : 9} fill="#050607" stroke={carre ? '#f2f6f3' : '#7f9b9a'} strokeWidth={1.2} />
            {(feux.length ? feux : ['eteint' as Feu]).map((f, i) => (
              <circle key={i} cx={x0 + 10 + i * 13} cy={y} r={5}
                fill={COULEUR_FEU[f] ?? '#283033'}
                className={f.includes('clignotant') ? 'cligne' : undefined} />
            ))}
            <text x={g2d ? x0 - 4 : x0 + largeur + 4} y={y + 4.5} fontSize={12.5} textAnchor={g2d ? 'end' : 'start'}
              fill={carre ? '#e8efe9' : '#7f9b9a'} fontWeight={carre ? 800 : 400}>{s.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

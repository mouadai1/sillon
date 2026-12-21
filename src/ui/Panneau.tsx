import type { Feu, Plaque } from '../engine/types';

// Dessin d'un panneau de signalisation lumineuse de type français :
// une cible noire à liseré blanc, les feux, l'œilleton, la plaque.

const COULEUR: Record<string, string> = {
  rouge: '#ff3b3b', jaune: '#ffc93a', vert: '#3ddc84', blanc: '#f4f7ff', violet: '#b06bff',
};

function lampes(feux: Feu[]): { c: string; cl: boolean; groupe: 'principal' | 'horizontal' | 'vertical' | 'croix' }[] {
  const res: ReturnType<typeof lampes> = [];
  for (const f of feux) {
    switch (f) {
      case 'eteint': break;
      case 'rouge': res.push({ c: 'rouge', cl: false, groupe: 'principal' }); break;
      case 'rouge_clignotant': res.push({ c: 'rouge', cl: true, groupe: 'principal' }); break;
      case 'jaune': res.push({ c: 'jaune', cl: false, groupe: 'principal' }); break;
      case 'jaune_clignotant': res.push({ c: 'jaune', cl: true, groupe: 'principal' }); break;
      case 'vert': res.push({ c: 'vert', cl: false, groupe: 'principal' }); break;
      case 'vert_clignotant': res.push({ c: 'vert', cl: true, groupe: 'principal' }); break;
      case 'blanc': res.push({ c: 'blanc', cl: false, groupe: 'principal' }); break;
      case 'blanc_clignotant': res.push({ c: 'blanc', cl: true, groupe: 'principal' }); break;
      case 'violet': res.push({ c: 'violet', cl: false, groupe: 'principal' }); break;
      case 'double_jaune_horizontal': res.push({ c: 'jaune', cl: false, groupe: 'horizontal' }); break;
      case 'double_jaune_horizontal_clignotant': res.push({ c: 'jaune', cl: true, groupe: 'horizontal' }); break;
      case 'double_jaune_vertical': res.push({ c: 'jaune', cl: false, groupe: 'vertical' }); break;
      case 'double_jaune_vertical_clignotant': res.push({ c: 'jaune', cl: true, groupe: 'vertical' }); break;
    }
  }
  return res;
}

export interface PropsPanneau {
  feux: Feu[];
  plaque?: Plaque;
  circulaire?: boolean;
  oeilleton?: boolean;      // œilleton présent
  oeilletonAllume?: boolean;
  guidon?: boolean;
  croix?: boolean;          // S.F.P.N.
  taille?: number;
}

export function Panneau({ feux, plaque, circulaire, oeilleton, oeilletonAllume, guidon, croix, taille = 150 }: PropsPanneau) {
  const L = lampes(feux);
  const principales = L.filter((l) => l.groupe === 'principal');
  const horiz = L.find((l) => l.groupe === 'horizontal');
  const vert = L.find((l) => l.groupe === 'vertical');
  const deuxRouges = principales.filter((l) => l.c === 'rouge' && !l.cl).length >= 2;
  const H = 260;
  const W = 130;
  const lampe = (cx: number, cy: number, c: string | null, cl = false, r = 11) => (
    <g key={`${cx}-${cy}`}>
      <circle cx={cx} cy={cy} r={r + 3} fill="#050607" />
      <circle cx={cx} cy={cy} r={r} fill={c ? COULEUR[c] : '#1d2326'} className={cl ? 'cligne' : undefined} />
      {c && <circle cx={cx - r * 0.35} cy={cy - r * 0.35} r={r * 0.3} fill="#fff" opacity={0.55} className={cl ? 'cligne' : undefined} />}
    </g>
  );

  const mat = <rect x={W / 2 - 4} y={140} width={8} height={H - 150} fill="#7c8a8c" />;
  const plaqueEl = plaque && (
    <g>
      <rect x={W / 2 - 20} y={186} width={40} height={30} rx={3}
        fill={['D', 'A', 'SFPN'].includes(plaque) ? '#f4f4ef' : '#0b0b0b'} stroke="#f4f4ef" strokeWidth={2} />
      <text x={W / 2} y={207} textAnchor="middle" fontSize={plaque.length > 2 ? 11 : 17} fontWeight={800}
        fill={['D', 'A', 'SFPN'].includes(plaque) ? '#0b0b0b' : '#f4f4ef'}>{plaque}</text>
    </g>
  );

  if (guidon) {
    const allume = principales.some((l) => l.c === 'rouge');
    return (
      <svg viewBox={`0 0 ${W} ${H}`} width={taille * (W / H)} height={taille} role="img" aria-label="guidon d'arrêt">
        {mat}
        <rect x={10} y={90} width={W - 20} height={34} rx={4} fill="#0b0b0b" stroke="#f4f4ef" strokeWidth={3} />
        <rect x={20} y={100} width={W - 40} height={14} rx={3} fill={allume ? COULEUR.rouge : '#1d2326'} />
        {plaqueEl}
      </svg>
    );
  }
  if (croix) {
    const allume = principales.length > 0;
    return (
      <svg viewBox={`0 0 ${W} ${H}`} width={taille * (W / H)} height={taille} role="img" aria-label="S.F.P.N.">
        {mat}
        <rect x={20} y={50} width={W - 40} height={90} rx={6} fill="#0b0b0b" stroke="#f4f4ef" strokeWidth={3} />
        {[0, 1, 2, 3, 4].map((i) => lampe(40 + i * 12.5, 65 + i * 15, allume ? 'jaune' : null, true, 5))}
        {[0, 1, 3, 4].map((i) => lampe(90 - i * 12.5, 65 + i * 15, allume ? 'jaune' : null, true, 5))}
        {plaqueEl}
      </svg>
    );
  }

  // Cible principale : jusqu'à 3 positions verticales.
  const positions = [52, 82, 112];
  const place: (ReturnType<typeof lampes>[number] | null)[] = [null, null, null];
  if (deuxRouges) {
    place[0] = { c: 'rouge', cl: false, groupe: 'principal' };
    place[2] = { c: 'rouge', cl: false, groupe: 'principal' };
    const autre = principales.find((l) => l.c !== 'rouge');
    if (autre) place[1] = autre;
  } else {
    principales.forEach((l, i) => (place[Math.min(2, i + (principales.length === 1 ? 1 : 0))] = l));
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={taille * (W / H)} height={taille} role="img"
      aria-label={L.length ? 'signal allumé' : 'signal éteint'}>
      {mat}
      {horiz && (
        <g>
          <rect x={W / 2 - 34} y={2} width={68} height={30} rx={5} fill="#0b0b0b" stroke="#f4f4ef" strokeWidth={2.5} />
          {lampe(W / 2 - 16, 17, horiz.c, horiz.cl, 8)}
          {lampe(W / 2 + 16, 17, horiz.c, horiz.cl, 8)}
        </g>
      )}
      {circulaire ? (
        <g>
          <circle cx={W / 2} cy={82} r={46} fill="#0b0b0b" stroke="#f4f4ef" strokeWidth={3} />
          {lampe(W / 2, 82, place[1]?.c ?? place[0]?.c ?? null, place[1]?.cl ?? place[0]?.cl)}
          {principales.length > 1 && lampe(W / 2 + 26, 82, principales[1].c, principales[1].cl, 9)}
        </g>
      ) : (
        <g>
          <rect x={W / 2 - 24} y={34} width={48} height={96} rx={8} fill="#0b0b0b" stroke="#f4f4ef" strokeWidth={3} />
          {positions.map((y, i) => lampe(W / 2, y, place[i]?.c ?? null, place[i]?.cl))}
          {oeilleton && (
            <g>
              <circle cx={W / 2 - 16} cy={146} r={6} fill="#050607" />
              <circle cx={W / 2 - 16} cy={146} r={3.6} fill={oeilletonAllume ? '#f4f7ff' : '#1d2326'} />
            </g>
          )}
        </g>
      )}
      {vert && (
        <g>
          <rect x={W - 30} y={40} width={26} height={60} rx={5} fill="#0b0b0b" stroke="#f4f4ef" strokeWidth={2.5} />
          {lampe(W - 17, 56, vert.c, vert.cl, 8)}
          {lampe(W - 17, 84, vert.c, vert.cl, 8)}
        </g>
      )}
      {plaqueEl}
    </svg>
  );
}

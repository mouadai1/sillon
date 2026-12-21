import type { GareDef, VueSimulation } from '../engine/types';

const COULEUR_FEU: Record<string, string> = {
  rouge: '#d1242f',
  rouge_clignotant: '#ff6b6b',
  jaune: '#e3b341',
  jaune_clignotant: '#ffd966',
  vert: '#3fb950',
  vert_clignotant: '#7ee787',
  blanc: '#f0f6fc',
  violet: '#a371f7',
  eteint: '#30363d',
  double_jaune_horizontal: '#e3b341',
  double_jaune_vertical: '#e3b341',
  double_jaune_horizontal_clignotant: '#ffd966',
  double_jaune_vertical_clignotant: '#ffd966',
};

interface Props {
  gare: GareDef;
  vue: VueSimulation;
  onSignal: (id: string) => void;
  onAppareil: (id: string) => void;
}

export function PlanDeVoies({ gare, vue, onSignal, onAppareil }: Props) {
  const echelleX = (pk: number) =>
    60 + ((pk - gare.pkDebut) / (gare.pkFin - gare.pkDebut)) * (gare.largeur - 120);

  return (
    <svg width="100%" viewBox={`0 0 ${gare.largeur} ${gare.hauteur}`} role="img">
      {gare.voies.map((voie) => (
        <g key={voie.id}>
          <text x={16} y={voie.y + 4} fill="#8b949e" fontSize={12}>
            {voie.nom}
          </text>
          <line
            x1={60} y1={voie.y} x2={gare.largeur - 60} y2={voie.y}
            stroke="var(--rail)" strokeWidth={3}
          />
        </g>
      ))}

      {gare.cantons.map((canton) => {
        const voie = gare.voies.find((v) => v.id === canton.voie);
        if (!voie) return null;
        const de = gare.noeuds.find((n) => n.id === canton.de);
        const vers = gare.noeuds.find((n) => n.id === canton.vers);
        if (!de || !vers) return null;
        const occupe = (vue.occupation[canton.id] ?? 0) !== 0;
        return (
          <line
            key={canton.id}
            x1={echelleX(de.pk)} y1={voie.y}
            x2={echelleX(vers.pk)} y2={voie.y}
            stroke={occupe ? 'var(--occupe)' : 'var(--rail)'}
            strokeWidth={occupe ? 7 : 3}
          />
        );
      })}

      {gare.appareils.map((a) => {
        const position = vue.positionsAppareils[a.id];
        const immobilise = vue.appareilsImmobilises[a.id] !== undefined;
        const voie = gare.voies.find((v) => Math.abs(v.y - a.y) < 1);
        return (
          <g key={a.id} onClick={() => onAppareil(a.id)} style={{ cursor: 'pointer' }}>
            <circle
              cx={echelleX(a.pk)} cy={voie?.y ?? a.y} r={7}
              fill={position === 'deviee' ? '#e3b341' : '#30363d'}
              stroke={immobilise ? '#d1242f' : '#8b949e'}
              strokeWidth={immobilise ? 2.5 : 1.5}
            />
            <text
              x={echelleX(a.pk)} y={(voie?.y ?? a.y) + 24}
              fill="#8b949e" fontSize={10} textAnchor="middle"
            >
              {a.label}
            </text>
          </g>
        );
      })}

      {gare.signaux.map((s) => {
        const ind = vue.indications[s.id];
        const voie = gare.voies.find((v) => v.id === s.voie);
        const y = (voie?.y ?? s.y) - 20;
        return (
          <g key={s.id} onClick={() => onSignal(s.id)} style={{ cursor: 'pointer' }}>
            <line x1={echelleX(s.pk)} y1={voie?.y ?? s.y} x2={echelleX(s.pk)} y2={y} stroke="#8b949e" strokeWidth={1.5} />
            {ind?.feux.map((f, i) => (
              <circle
                key={i}
                cx={echelleX(s.pk)} cy={y - i * 11} r={4.5}
                fill={COULEUR_FEU[f] ?? '#30363d'}
                stroke="#0e1116" strokeWidth={1}
              />
            ))}
            <text x={echelleX(s.pk) + 9} y={y + 4} fill="#8b949e" fontSize={10}>
              {s.label}
            </text>
          </g>
        );
      })}

      {vue.trains.map((t) => {
        const voie = gare.voies.find((v) => v.id === t.voie);
        if (!voie || !t.cantonId) return null;
        const canton = gare.cantons.find((c) => c.id === t.cantonId);
        const noeud = gare.noeuds.find((n) => n.id === canton?.de);
        if (!noeud) return null;
        return (
          <g key={t.uid}>
            <rect
              x={echelleX(noeud.pk)} y={voie.y - 6}
              width={26} height={12} rx={3}
              fill="#58a6ff"
            />
            <text x={echelleX(noeud.pk) + 30} y={voie.y - 10} fill="#58a6ff" fontSize={11}>
              {t.numero} · {Math.round(t.vitesse)} km/h
            </text>
          </g>
        );
      })}
    </svg>
  );
}

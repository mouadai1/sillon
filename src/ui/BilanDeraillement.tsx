import type { Bilan } from './adv/degats';

export default function BilanDeraillement({ bilan, voir }: { bilan: Bilan; voir?: () => void }) {
  return (
    <section className="bilan-der" aria-label="Bilan du déraillement">
      <h4>{bilan.titre}</h4>
      <p className="bilan-cause"><strong>Cause :</strong> {bilan.cause}</p>
      {voir && <button className="puce" onClick={voir}>Voir le point de montée</button>}
      <h5>Comment il s’est produit</h5>
      <ol className="bilan-deroulement">
        {bilan.deroulement.map((d, i) => <li key={i}>{d}</li>)}
      </ol>
      <h5>Ce qu’il a endommagé (voie et appareil)</h5>
      <table className="bilan-degats">
        <tbody>
          {bilan.degats.map((d) => (
            <tr key={d.piece}><th scope="row">{d.piece}</th><td>{d.etat}</td></tr>
          ))}
        </tbody>
      </table>
      <h5>Matériel roulant</h5>
      <ul>{bilan.materiel.map((m) => <li key={m}>{m}</li>)}</ul>
      <h5>Mesures à prendre</h5>
      <ol>{bilan.mesures.map((m) => <li key={m}>{m}</li>)}</ol>
      <p className="doux petit-texte">Les repères rouges dans la vue montrent le point de montée, le point de chute et les pièces endommagées. Les mesures suivent les principes généraux ; les consignes locales et le règlement en vigueur font foi.</p>
    </section>
  );
}

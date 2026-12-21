import { Component, type ReactNode } from 'react';

export class Garde extends Component<{ children: ReactNode; retour: () => void }, { erreur: string | null }> {
  state = { erreur: null as string | null };
  static getDerivedStateFromError(e: unknown) {
    return { erreur: e instanceof Error ? e.message : String(e) };
  }
  render() {
    if (!this.state.erreur) return this.props.children;
    return (
      <div style={{ padding: 24, maxWidth: 640 }}>
        <h2 style={{ marginBottom: 10 }}>Cet écran n’a pas pu s’afficher.</h2>
        <p className="doux">Le reste de Sillon fonctionne. Revenez au menu et réessayez ; si le problème persiste, signalez-le avec ce message :</p>
        <pre style={{ whiteSpace: 'pre-wrap', background: 'var(--pan)', padding: 12, borderRadius: 8 }}>{this.state.erreur}</pre>
        <button className="primaire" onClick={() => { this.setState({ erreur: null }); this.props.retour(); }}>← Menu</button>
      </div>
    );
  }
}

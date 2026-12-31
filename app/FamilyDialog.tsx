/**
 * Choix de la famille à l'ouverture d'ULTIME (section 8.1) : Classique, Long ou Mélange. Le dernier choix
 * est présélectionné ; on peut en changer avant de jouer.
 */
import { useState } from 'react';
import { TEXTS } from '../texts/fr';
import { FAMILY_CHOICES, type FamilyChoice } from './data/families';
import { Modal } from './game/dialogs';

const H = TEXTS.home;

export function FamilyDialog(props: {
  level: string;
  initial: FamilyChoice;
  /** Grilles jamais jouées et grilles au total, pour chaque choix. */
  counts: Record<FamilyChoice, { unplayed: number; total: number }>;
  onPlay: (choice: FamilyChoice) => void;
  onCancel: () => void;
}) {
  const [choice, setChoice] = useState(props.initial);
  return (
    <Modal onClose={props.onCancel}>
      <h2>{H.familyTitle(props.level)}</h2>
      <div className="family-choices">
        {FAMILY_CHOICES.map((c) => (
          <button
            key={c}
            type="button"
            className={c === choice ? 'chosen' : ''}
            aria-pressed={c === choice}
            disabled={props.counts[c].total === 0}
            onClick={() => setChoice(c)}
          >
            <strong>{H.families[c]}</strong>
            <span>{H.familyHelp[c]}</span>
            <span>{H.unplayed(props.counts[c].unplayed)}</span>
          </button>
        ))}
      </div>
      <div className="modal-actions">
        <button type="button" className="secondary" onClick={props.onCancel}>
          {H.cancel}
        </button>
        <button type="button" className="primary" onClick={() => props.onPlay(choice)}>
          {H.play}
        </button>
      </div>
    </Modal>
  );
}

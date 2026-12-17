import type { SpiceGift } from '@shared/play/spiceReserve';
import { RadialMenu } from '@ui/control/RadialMenu';

import type { TableProjection } from '../../db/tabletop/TableSession';

type Props = Readonly<{
  gift: NonNullable<TableProjection['spiceGift']>;
  onGive: (as: SpiceGift) => void;
  onClose: () => void;
}>;

/*
 * The bribe-or-payment ring over the token spice waits above: a bribe, set on that faction's bribe pile,
 * or a payment straight into its spice reserve. The viewer's own token asks the same, in "your" words.
 */
export function SpiceGiftRing({ gift, onGive, onClose }: Props) {
  const amount = `${gift.amount} spice`;
  return (
    <RadialMenu
      key={`${gift.factionId}:${gift.x}:${gift.y}`}
      name={gift.own ? `Keep ${amount}` : `Give ${amount} to ${gift.name}`}
      hub={gift.own ? amount : `${amount} to ${gift.name}`}
      x={gift.x}
      y={gift.y}
      actions={[
        {
          key: 'bribe',
          label: gift.own ? 'Bribe: onto your bribe pile' : `Bribe ${gift.name}: onto its bribe pile`,
          icon: 'bribe',
          onSelect: () => onGive('bribe'),
        },
        {
          key: 'payment',
          label: gift.own ? 'Payment: into your spice reserve' : `Pay ${gift.name}: into its spice reserve`,
          icon: 'pay',
          onSelect: () => onGive('payment'),
        },
      ]}
      onClose={onClose}
    />
  );
}

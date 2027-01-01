import { strength, summary } from './forceDial';
import { instructions } from './wheelModel';
import { display } from './wheelState';
import type { Dial, Paint, WheelPlay, WheelServices } from './wheelState';

export function description(owner: string, dial?: Dial, play?: WheelPlay) {
  if (!dial?.revealed) {
    return instructions;
  }
  const lines: string[] = [];
  const binding = play?.dials?.[owner];
  if (binding && dial.counts) {
    lines.push(summary(binding, dial));
  }
  switch (dial.payment?.status) {
    case 'open':
      lines.push(
        'After traitor calls, drop ' +
          owner +
          "'s crest here to pay " +
          dial.spice +
          ' spice to the bank. For a split or different cost, pay by hand.'
      );
      break;
    case 'paid':
      lines.push('Paid ' + dial.spice + ' spice to the bank.');
      break;
    case 'sending':
      lines.push('Moving spice to the bank.');
      break;
    case 'check':
      lines.push('Check ' + owner + "'s spice case and the bank before settling by hand.");
      break;
    case 'manual':
      lines.push('Settle any remaining spice by hand.');
      break;
  }
  lines.push(
    dial.station ? 'Resolve the battle to reset both private wheels.' : 'Remove the pieces and flip to reset.'
  );
  return lines.join('\n');
}

function wheelLabel(name: string, dial: Dial) {
  const seal = dial.seal ?? dial.opening;
  const visible = dial.revealed || seal;
  let label = strength(dial.value);
  let size = label.length > 3 ? 118 : 145;
  if (seal) {
    name += ' / Sealed' + (seal.opponent ? ' against ' + seal.opponent : '');
    label = 'SEALED';
    size = 66;
  } else if (dial.revealed) {
    name += ' / Strength ' + label;
  }
  return { name, seal, visible, label, size };
}

type Detail = Parameters<WheelServices['readout']['print']>[4];

function costLabel(dial: Extract<Dial, { counts: number[] }>, detail: Detail) {
  const paid = dial.payment?.status === 'paid';
  const cost = (paid ? 'Paid ' : '') + dial.spice + (dial.bonus > 0 ? '  +' + dial.bonus : '');
  const wide = cost.length > 2;
  return detail(wide ? 118 : 101, 69, cost, wide ? 43 : 83, paid ? '#08584F' : undefined);
}

function adjustments(object: GObject, dial: Dial, detail: Detail) {
  let ink = '';
  if (dial.strength !== undefined && dial.value !== dial.strength) {
    const delta = dial.value - dial.strength;
    const text = (delta > 0 ? '+' : '') + strength(delta);
    ink += detail(-82, 68, text, text.length > 4 ? 52 : 73);
  }
  if (dial.counts && !object.getGMNotes().endsWith(':basic')) {
    ink += costLabel(dial, detail);
  }
  return ink;
}

/* Mirror the public side to keep cost under the printed spice emblem. */
export function createWheelPaint({ plan, readout }: WheelServices): Paint {
  return function paint(object, owner, dial, play) {
    object.tooltip = !dial || !!dial.revealed;
    const base = owner + ' battle wheel';
    object.setDescription(description(owner, dial, play));
    if (!dial) {
      readout.clear(object);
      object.setName(base);
      plan.paint(object, owner, dial, '');
      return;
    }
    const { name, seal, visible, label, size } = wheelLabel(base, dial);
    object.setName(name);
    const face = visible ? 'rotation="0 180 0"' : 'visibility="' + owner + '"';
    let ink = `<Text position="0 168 ${visible ? 13 : -13}" ${face} width="460" height="180" fontSize="${size}" fontStyle="Bold" scale="0.4 0.4 0.4" color="#FFF4CC" outline="#21170C" outlineSize="3 3" raycastTarget="false">${label}</Text>`;
    if (seal) {
      plan.paint(object, owner, dial, ink);
      return;
    }

    function detail(x: number, y: number, text: string, fontSize: number, color = '#442E19') {
      return `<Text position="${visible ? -x : x} ${y} ${visible ? 17 : -17}" ${face} width="440" height="100" fontSize="${fontSize}" fontStyle="Bold" scale="0.4 0.4 0.4" color="${color}" outline="#FBEACE" outlineSize="2 2" raycastTarget="false">${text}</Text>`;
    }
    ink += adjustments(object, dial, detail);
    ink += readout.print(object, owner, dial, play?.dials?.[owner], detail, plan.troop);
    if (display(object)) {
      object.UI.setXml(ink);
    } else {
      plan.paint(object, owner, dial, ink);
    }
  };
}
